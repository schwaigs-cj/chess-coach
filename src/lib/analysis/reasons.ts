import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { applyUci, attacksFrom, parseUci, phaseOf, PIECE_NAME, VALUE } from './tactics';

// Why a move is good, in the words a coach would use: "develops your knight",
// "takes space in the center", "forks the king and the rook". Every reason is
// a check on the actual position, so nothing is said that isn't on the board.
// Claims about winning material are played out against every legal reply
// before they are made. Works from a position and a move alone, so games
// analysed before this existed get reasons too.

export type ReasonKind =
  | 'mate'
  | 'win'
  | 'promote'
  | 'fork'
  | 'skewer'
  | 'threat'
  | 'mate-threat'
  | 'pin'
  | 'stop-mate'
  | 'save'
  | 'trade'
  | 'sacrifice'
  | 'check'
  | 'castle'
  | 'develop'
  | 'center'
  | 'passed-pawn'
  | 'file'
  | 'seventh'
  | 'outpost'
  | 'king'
  | 'open-line'
  | 'pressure'
  | 'defend'
  | 'activity'
  | 'space';

export type Reason = {
  kind: ReasonKind;
  /** Follows the move or "it": "develops your knight". */
  does: string;
  /** A follow-up sentence, when the reason needs one. */
  then?: string;
};

/** Reasons that win or save something concrete, as opposed to improving the position. */
const CONCRETE = new Set<ReasonKind>([
  'mate', 'win', 'promote', 'fork', 'skewer', 'threat', 'mate-threat', 'pin', 'stop-mate', 'save',
]);
export const isConcrete = (reason: Reason) => CONCRETE.has(reason.kind);

/** Pawns of material that count as winning something worth naming. */
const WORTH_WINNING = 2;
/** Pawns a forced win must net before the coach promises it. */
const WORTH_PROMISING = 3;

type Spot = { type: PieceSymbol; square: Square };
type Ray = [number, number];

const CENTER = ['d4', 'e4', 'd5', 'e5'];
const HOME_MINORS: Record<Color, string[]> = { w: ['b1', 'c1', 'f1', 'g1'], b: ['b8', 'c8', 'f8', 'g8'] };
const DIAGONALS: Ray[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STRAIGHTS: Ray[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const other = (color: Color): Color => (color === 'w' ? 'b' : 'w');
const fileOf = (square: string) => square.charCodeAt(0) - 97;
/** Rank counted from the player's own side: 1 is their back rank, 8 the far one. */
const rankFor = (color: Color, square: string) => (color === 'w' ? Number(square[1]) : 9 - Number(square[1]));
const squareAt = (file: number, rank: number) =>
  file >= 0 && file < 8 && rank >= 1 && rank <= 8 ? ((String.fromCharCode(97 + file) + rank) as Square) : null;
const centerDistance = (square: string) => Math.max(Math.abs(fileOf(square) - 3.5), Math.abs(Number(square[1]) - 4.5));

/** The same position with the other side to move, to see what a side would do with a free move. */
function passTurn(fen: string) {
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return new Chess(parts.join(' '));
}

function tryMove(chess: Chess, from: string, to: string) {
  try {
    return chess.move({ from, to, promotion: 'q' });
  } catch {
    return null;
  }
}

/**
 * Pawns the side to move nets by capturing on a square, with both sides
 * recapturing there only while it pays. Only legal captures count, so pinned
 * pieces neither take nor defend.
 */
export function gainOn(chess: Chess, square: Square): number {
  const target = chess.get(square);
  if (!target || target.color === chess.turn()) return 0;
  const takers = chess
    .attackers(square, chess.turn())
    .sort((a, b) => VALUE[chess.get(a)!.type] - VALUE[chess.get(b)!.type]);
  for (const from of takers) {
    const net = captureNet(chess, from, square);
    if (net !== null) return Math.max(0, net);
  }
  return 0;
}

/** Pawns netted by one particular capture, after the best recaptures. Null if it isn't legal. */
function captureNet(chess: Chess, from: Square, to: Square): number | null {
  const move = tryMove(chess, from, to);
  if (!move) return null;
  const net =
    (move.captured ? VALUE[move.captured] : 0) + (move.promotion ? VALUE.q - VALUE.p : 0) - gainOn(chess, to);
  chess.undo();
  return net;
}

function piecesOf(chess: Chess, color: Color): Spot[] {
  return chess
    .board()
    .flat()
    .filter((p) => p !== null && p.color === color)
    .map((p) => ({ type: p!.type, square: p!.square }));
}

const mateInOne = (chess: Chess) => chess.moves().find((san) => san.endsWith('#'));

/**
 * Pawns the player is sure to net on one of `targets` whatever the opponent
 * replies, counting anything the reply itself takes. 0 when a reply saves the lot.
 */
function sureGain(fenAfter: string, targets: Square[]): number {
  const chess = new Chess(fenAfter);
  let worst = Infinity;
  for (const reply of chess.moves({ verbose: true })) {
    chess.move(reply.san);
    const lost = (reply.captured ? VALUE[reply.captured] : 0) + (reply.promotion ? VALUE.q - VALUE.p : 0);
    // A target that moved is still a target if it can be taken where it went.
    const best = Math.max(
      0,
      ...targets.map((sq) => gainOn(chess, sq)),
      targets.includes(reply.from) || reply.captured ? gainOn(chess, reply.to) : 0,
    );
    if (chess.isCheckmate() || chess.isDraw()) worst = 0;
    else worst = Math.min(worst, best - lost);
    chess.undo();
    if (worst < WORTH_PROMISING) return 0;
  }
  return worst === Infinity ? 0 : worst;
}

/** The first two pieces on a line from a square. */
function firstTwoOn(chess: Chess, from: Square, [df, dr]: Ray) {
  const found: (Spot & { color: Color })[] = [];
  for (let i = 1; i < 8 && found.length < 2; i++) {
    const sq = squareAt(fileOf(from) + df * i, Number(from[1]) + dr * i);
    if (!sq) break;
    const piece = chess.get(sq);
    if (piece) found.push({ ...piece, square: sq });
  }
  return found;
}

/** Enemy pieces lined up behind one another as seen by a bishop, rook or queen. */
function linedUp(chess: Chess, square: Square) {
  const piece = chess.get(square);
  if (!piece || !'brq'.includes(piece.type)) return [];
  const rays = piece.type === 'b' ? DIAGONALS : piece.type === 'r' ? STRAIGHTS : [...DIAGONALS, ...STRAIGHTS];
  return rays
    .map((ray) => firstTwoOn(chess, square, ray))
    .filter((pair) => pair.length === 2 && pair.every((p) => p.color !== piece.color))
    .map(([front, back]) => ({ front, back }));
}

function isPassed(chess: Chess, square: Square, color: Color) {
  return !piecesOf(chess, other(color)).some(
    (p) =>
      p.type === 'p' &&
      Math.abs(fileOf(p.square) - fileOf(square)) <= 1 &&
      rankFor(color, p.square) > rankFor(color, square),
  );
}

/** Squares a piece can go to without running into its own side. */
const reach = (chess: Chess, square: Square) =>
  attacksFrom(chess, square).filter((sq) => chess.get(sq)?.color !== chess.get(square)?.color).length;

const named = (s: Spot) => `${PIECE_NAME[s.type]} on ${s.square}`;
const listed = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const amount = (pawns: number) =>
  pawns >= 9 ? 'a queen' : pawns >= 5 ? 'at least a rook' : 'at least a piece';

/**
 * What a move does for the side playing it, strongest reason first. `mine`
 * says whether that side is the player being spoken to, for "your" / "their".
 */
export function reasonsFor(fen: string, uci: string, mine = true): Reason[] {
  const played = applyUci(fen, uci);
  if (!played) return [];
  const { chess: after, move } = played;
  const before = new Chess(fen);
  const fenAfter = after.fen();
  const me = move.color;
  const them = other(me);
  const own = mine ? 'your' : 'their';
  const enemy = mine ? 'their' : 'your';
  const subject = mine ? 'you' : 'they';
  const defender = mine ? 'They' : 'You';
  const to = move.to as Square;
  const from = move.from as Square;
  const type = move.promotion ?? move.piece;
  const mover: Spot = { type: move.piece, square: from };
  const phase = phaseOf(fen, (before.moveNumber() - 1) * 2);
  const out: Reason[] = [];
  const add = (kind: ReasonKind, does: string, then?: string) => out.push({ kind, does, then });

  if (after.isCheckmate()) return [{ kind: 'mate', does: 'is checkmate' }];

  const givesCheck = after.inCheck();
  const lossOnTo = gainOn(after, to);
  const taken = move.captured ? VALUE[move.captured] : 0;
  const net = taken + (move.promotion ? VALUE[move.promotion] - VALUE.p : 0) - lossOnTo;
  const safe = lossOnTo === 0;
  /** The position with a free second move for the player, for "threatens to". */
  const again = passTurn(fenAfter);
  /** The position before the move, had it been the opponent's turn. Meaningless in check. */
  const theirTurn = before.inCheck() ? null : passTurn(fen);

  // Taking things.
  if (move.promotion) add('promote', `promotes to a ${PIECE_NAME[move.promotion]}`);
  if (move.captured) {
    const victim = `${enemy} ${PIECE_NAME[move.captured]} on ${to}`;
    // Winning a piece while leaving one of your own to be taken isn't winning it for free.
    // A check only puts that off, so there the look is from before the move.
    const loose = givesCheck && theirTurn ? theirTurn : after;
    const givenBack = Math.max(0, ...piecesOf(after, me).filter((p) => p.square !== to).map((p) => gainOn(loose, p.square)));
    if (move.promotion || (net > 0 && givenBack >= net)) add('win', `takes ${victim}`);
    else if (net >= taken) add('win', move.captured === 'p' ? `wins ${enemy} pawn on ${to}` : `wins ${victim} for free`);
    else if (net > 0 && taken > VALUE[move.piece]) add('win', `wins ${victim} for ${own} ${PIECE_NAME[move.piece]}`);
    else if (net > 0) add('win', `takes ${victim} and comes out ahead`);
    else if (net === 0)
      add('trade', move.captured === move.piece ? `trades ${PIECE_NAME[move.piece]}s` : `takes ${victim} in an even trade`);
  }

  // Attacks the move creates. Anything already under attack isn't this move's doing.
  const enemies = piecesOf(after, them);
  const fresh = enemies.filter(
    (p) =>
      p.type !== 'k' &&
      p.type !== 'p' &&
      gainOn(again, p.square) >= WORTH_WINNING &&
      gainOn(before, p.square) < WORTH_WINNING,
  );
  const seen = new Set<Square>(attacksFrom(after, to));
  const hits = fresh.filter((p) => seen.has(p.square) && (captureNet(again, to, p.square) ?? 0) >= WORTH_WINNING);
  const uncovered = fresh.filter((p) => !hits.includes(p));
  const king = enemies.find((p) => p.type === 'k')!;
  const hitsKing = givesCheck && seen.has(king.square);
  const forked = hitsKing ? [king, ...hits] : hits;
  const named2 = new Set<Square>();

  if (forked.length >= 2 && safe) {
    const sure = sureGain(fenAfter, hits.map((p) => p.square));
    add(
      'fork',
      `forks ${enemy} ${listed(forked.map(named))}`,
      sure ? `${defender} can’t save everything, so ${subject} win ${amount(sure)}.` : undefined,
    );
    forked.forEach((p) => named2.add(p.square));
  }

  if (safe) {
    const already = linedUp(before, from);
    for (const { front, back } of linedUp(after, to)) {
      if (named2.has(front.square)) continue;
      if (already.some((l) => l.front.square === front.square && l.back.square === back.square)) continue;
      const worthPinning = front.type !== 'p' && front.type !== 'k';
      if (worthPinning && (back.type === 'k' || (back.type === 'q' && type !== 'q' && VALUE[front.type] < VALUE.q))) {
        add('pin', `pins ${enemy} ${named(front)} to the ${PIECE_NAME[back.type]}`);
        named2.add(front.square);
      } else if (
        front.type === 'k' &&
        back.type !== 'p' &&
        (VALUE[back.type] > VALUE[type] || after.attackers(back.square, them).every((sq) => sq === king.square))
      ) {
        const sure = sureGain(fenAfter, [back.square]);
        if (!sure) continue;
        add('skewer', `checks the king with ${enemy} ${named(back)} lined up behind it`, `When the king moves, ${subject} win ${amount(sure)}.`);
        named2.add(back.square);
      }
    }
  }

  for (const p of hits) {
    if (named2.has(p.square) || !safe) continue;
    const sure = sureGain(fenAfter, [p.square]);
    add('threat', `attacks ${enemy} ${named(p)}`, sure ? `There’s no good way to save it, so ${subject} win ${amount(sure)}.` : undefined);
    named2.add(p.square);
  }
  for (const p of uncovered) {
    if (named2.has(p.square)) continue;
    // Only call it uncovered when a piece that stayed put now has a line it didn't have.
    const opened = after
      .attackers(p.square, me)
      .find((sq) => sq !== to && !before.attackers(p.square, me).includes(sq) && (captureNet(again, sq, p.square) ?? 0) >= WORTH_WINNING);
    // A check stops them defending anything for a move, so other pieces look free to take when they aren't.
    if (givesCheck && !opened) continue;
    add(
      'threat',
      opened
        ? `uncovers an attack on ${enemy} ${named(p)} from ${own} ${named({ type: after.get(opened)!.type, square: opened })}`
        : `threatens to win ${enemy} ${named(p)}`,
    );
    named2.add(p.square);
  }
  if (!givesCheck) {
    const mate = mateInOne(again);
    if (mate && !mateInOne(before)) add('mate-threat', `threatens checkmate with ${mate}`);
  }

  // Trouble the move gets out of.
  if (theirTurn) {
    const danger = mateInOne(theirTurn);
    if (danger && !mateInOne(after)) add('stop-mate', `stops the threat of ${danger}`);
    if (!move.captured && safe && gainOn(theirTurn, from) >= WORTH_WINNING)
      add('save', `moves ${own} ${named(mover)} out of danger`);
    // In check the opponent has no time to take anything, so "protects" would prove nothing.
    if (!givesCheck) {
      for (const p of piecesOf(after, me)) {
        if (p.square === to || p.type === 'k') continue;
        // Castling moves the rook too; only pieces that stayed put were in danger there.
        if (before.get(p.square)?.type !== p.type || before.get(p.square)?.color !== me) continue;
        const risk = gainOn(theirTurn, p.square);
        if (risk < 1 || gainOn(after, p.square) > 0) continue;
        const attackers = theirTurn.attackers(p.square, them);
        const kind: ReasonKind = risk >= WORTH_WINNING ? 'save' : 'defend';
        if (move.captured && attackers.includes(to)) add(kind, `removes the piece attacking ${own} ${named(p)}`);
        else if (after.attackers(p.square, me).length > before.attackers(p.square, me).length)
          add(kind, `defends ${own} ${named(p)}`);
        else if (after.attackers(p.square, them).length < attackers.length)
          add(kind, `blocks the attack on ${own} ${named(p)}`);
      }
    }
  }

  if (givesCheck && !out.some((r) => r.kind === 'fork' || r.kind === 'skewer')) add('check', 'gives check');
  if (net <= -WORTH_WINNING)
    add('sacrifice', `gives up ${own} ${PIECE_NAME[move.piece]} on purpose`, 'The engine judges it’s worth the price.');

  // Improving the position.
  if (move.san.startsWith('O-O')) add('castle', `gets ${own} king to safety and brings the rook toward the center`);

  const seesCenter = CENTER.some((sq) => seen.has(sq as Square));
  const developing = (move.piece === 'n' || move.piece === 'b') && HOME_MINORS[me].includes(from) && phase !== 'endgame';
  if (developing)
    add('develop', `develops ${own} ${PIECE_NAME[move.piece]}${CENTER.includes(to) || seesCenter ? ' toward the center' : ''}`);

  if (move.piece === 'p') {
    const rank = rankFor(me, to);
    if (isPassed(after, to, me) && !move.promotion) {
      if (!isPassed(before, from, me)) add('passed-pawn', 'creates a passed pawn, with no enemy pawn left to stop it');
      else add('passed-pawn', `pushes ${own} passed pawn closer to promotion`);
    } else if (phase !== 'endgame' && CENTER.includes(to)) {
      add('center', 'takes control of the center');
    }
    const challenged = [...seen].filter((sq) => {
      const p = after.get(sq);
      return p?.color === them && p.type === 'p';
    });
    if (!move.captured && safe && challenged.length)
      add('pressure', `challenges ${enemy} pawn on ${challenged[0]}`);
    else if (phase !== 'endgame' && !CENTER.includes(to) && seesCenter && safe) add('center', 'fights for the center');

    const freed = piecesOf(after, me).find(
      (p) => p.type === 'b' && HOME_MINORS[me].includes(p.square) && reach(before, p.square) === 0 && reach(after, p.square) > 0,
    );
    if (freed && phase !== 'endgame') add('open-line', `opens a path for ${own} ${named(freed)}`);
    if (safe && !move.captured && rank >= 5 && !CENTER.includes(to) && !isPassed(after, to, me) && phase !== 'endgame')
      add('space', `gains space on the ${fileOf(to) < 4 ? 'queenside' : 'kingside'}`);
  }

  if (move.piece === 'n' && phase !== 'endgame' && safe && !developing) {
    const rank = rankFor(me, to);
    const backed = after.attackers(to, me).some((sq) => after.get(sq)?.type === 'p');
    // An enemy pawn on a neighbouring file that hasn't passed the knight could still chase it.
    const chased = piecesOf(after, them).some(
      (p) => p.type === 'p' && Math.abs(fileOf(p.square) - fileOf(to)) === 1 && rankFor(me, p.square) > rank,
    );
    if (rank >= 4 && rank <= 6 && backed && !chased)
      add('outpost', `plants ${own} knight on ${to}, where no pawn can chase it away`);
    else if (CENTER.includes(to)) add('center', `puts ${own} knight in the center`);
  }

  if (move.piece === 'r' && !move.captured) {
    const pawnsOn = (file: number, color: Color) =>
      piecesOf(after, color).filter((p) => p.type === 'p' && fileOf(p.square) === file).length;
    const openness = (file: number) => (pawnsOn(file, me) ? 0 : pawnsOn(file, them) ? 1 : 2);
    const now = openness(fileOf(to));
    if (rankFor(me, to) === 7 && rankFor(me, from) !== 7 && safe) add('seventh', `gets ${own} rook to the seventh rank, behind the pawns`);
    else if (fileOf(to) !== fileOf(from) && now > openness(fileOf(from)))
      add('file', `puts ${own} rook on the ${now === 2 ? 'open' : 'half-open'} ${to[0]}-file`);
  }

  if (move.piece === 'k' && phase === 'endgame' && centerDistance(to) < centerDistance(from))
    add('king', `brings ${own} king toward the center, where it’s strongest in an endgame`);

  // Quieter pressure, for when nothing above says it.
  if (!move.captured && safe && move.piece !== 'p' && move.piece !== 'k') {
    const facing = [...seen].find((sq) => {
      const p = after.get(sq);
      return p?.color === them && p.type === type && p.type !== 'p' && after.attackers(sq, them).length > 0;
    });
    if (facing && !before.attackers(facing, me).includes(from) && !named2.has(facing)) add('trade', `offers to trade ${PIECE_NAME[type]}s`);
    const pawn = enemies.find(
      (p) => p.type === 'p' && seen.has(p.square) && gainOn(again, p.square) >= 1 && gainOn(before, p.square) === 0,
    );
    if (pawn) add('pressure', `attacks ${enemy} ${named(pawn)}`);
  }
  if (safe && 'nbrq'.includes(move.piece) && !developing) {
    const was = reach(before, from);
    const now = reach(after, to);
    if (now >= was + 3) add('activity', `gives ${own} ${PIECE_NAME[move.piece]} more room (${now} squares to go to instead of ${was})`);
  }

  return out;
}

/** Whether the opponent's best capture after a move wins them nothing worth naming. */
export function leavesNothingLoose(fen: string, uci: string): boolean {
  const played = applyUci(fen, uci);
  if (!played) return false;
  const { chess, move } = played;
  return piecesOf(chess, move.color).every((p) => p.type === 'k' || gainOn(chess, p.square) < WORTH_WINNING);
}

/** The one or two reasons worth saying: concrete ones first, then what improves the position. */
export function topReasons(reasons: Reason[], count = 2): Reason[] {
  // `reasonsFor` already lists them in order of weight, apart from trades and
  // checks, which only matter when nothing better explains the move.
  const minor = (r: Reason) => r.kind === 'trade' || r.kind === 'check' || r.kind === 'activity' || r.kind === 'pressure';
  const rank = (r: Reason) => (isConcrete(r) ? 0 : minor(r) ? 2 : 1);
  return reasons
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    // More room for a piece is only worth saying when nothing concrete is.
    .filter(({ r }, i, all) => r.kind !== 'activity' || (i === 0 && all.length === 1) || !isConcrete(all[0].r))
    .slice(0, count)
    .map(({ r }) => r);
}

/** "develops your knight and attacks their queen on d5", plus any follow-up sentences. */
export function sayReasons(reasons: Reason[], count = 2): { does: string; then: string } | null {
  const top = topReasons(reasons, count);
  if (!top.length) return null;
  return {
    does: top.map((r) => r.does).join(' and '),
    then: top.flatMap((r) => (r.then ? [` ${r.then}`] : [])).slice(0, 1).join(''),
  };
}
