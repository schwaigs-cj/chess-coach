import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { whatItAllows } from '../analysis/explain';
import { reasonsFor, sayReasons } from '../analysis/reasons';
import { applyUci, attacksFrom, isFork, materialWonBy, PIECE_NAME, VALUE } from '../analysis/tactics';
import type { AnalysedMove, GameAnalysis, Motif, MoveClass } from '../analysis/types';
import type { ImportedGame } from '../import/types';

// Turns one of your own mistakes into a short guided lesson. Every sentence is
// built from facts the app can check: the stored engine analysis (winning
// chances, best move, the punishing reply) and one-move board checks (what a
// capture takes, what a fork hits). Where the app can't tell *why* a move was
// bad, the text says what the engine measured and nothing more.

export type UciMove = { uci: string; san: string };

/** Lessons are grouped into units, one per kind of mistake. */
export type Unit = Motif;

export type Lesson = {
  /** Same id the spaced-repetition deck uses for this position (`m:<game>:<ply>`). */
  id: string;
  gameId: string;
  ply: number;
  opponent: string;
  color: Color;
  /** "14." for White, "14…" for Black. */
  moveNumber: string;
  cls: MoveClass;
  unit: Unit;
  fen: string;
  /** The opponent's move that led to this position, for the board highlight. */
  lastMove?: { from: string; to: string };
  played: UciMove;
  best: UciMove;
  fenAfterPlayed: string;
  /** The engine's best reply to the move you played. */
  punish?: UciMove;
  /** What your opponent actually played next, if the game went on. */
  gameReply?: UciMove;
  winBefore: number;
  winAfter: number;
  /** Mate distance from the analysis, when there is one: for you before, against you after. */
  mateBefore?: number;
  mateAfter?: number;
  text: LessonText;
};

export type LessonText = {
  /** One line: where you were in the game. */
  setup: string;
  /** What your move allowed or missed, and what it cost. */
  happened: string;
  /** What to look for now. Doesn't give the move away. */
  goal: string;
  /** Hint ladder, gentlest first. The last step (an arrow) is drawn by the board. */
  hints: [string, string];
  /** Why the better move works. */
  why: string;
  /** The rule to carry into the next game. */
  takeaway: string;
};

export { PIECE_NAME };

export const UNIT_INFO: Record<Unit, { title: string; blurb: string }> = {
  'hung-piece': { title: 'Guard your pieces', blurb: 'Moves that left something free to take.' },
  'missed-capture': { title: 'Take what’s free', blurb: 'Material your opponent left loose.' },
  'allowed-fork': { title: 'Dodge the double attack', blurb: 'Moves that walked into a fork.' },
  'missed-fork': { title: 'Find the fork', blurb: 'Double attacks you could have played.' },
  'allowed-mate': { title: 'Keep your king safe', blurb: 'Moves that let your opponent force mate.' },
  'missed-mate': { title: 'Finish the game', blurb: 'Forced checkmates you didn’t play.' },
  tactic: { title: 'Look one move deeper', blurb: 'Tactics a move or two below the surface.' },
  positional: { title: 'Hold the position', blurb: 'Ground given away without a tactic.' },
};

/** Units in teaching order: the simplest checks first. */
export const UNIT_ORDER: Unit[] = [
  'hung-piece',
  'missed-capture',
  'allowed-mate',
  'missed-mate',
  'allowed-fork',
  'missed-fork',
  'tactic',
  'positional',
];

const pct = (win: number) => `${Math.round(win)}%`;
const other = (color: Color): Color => (color === 'w' ? 'b' : 'w');

/** "your knight on f3" style names for the pieces a move attacks or takes. */
type Target = { type: PieceSymbol; square: Square };
const nameOf = (t: Target) => `${PIECE_NAME[t.type]} on ${t.square}`;
const joinTargets = (targets: Target[], owner: string) =>
  targets.length === 1
    ? `${owner} ${nameOf(targets[0])}`
    : `${owner} ${targets.slice(0, -1).map(nameOf).join(', ')} and ${nameOf(targets[targets.length - 1])}`;

/** The piece a move captures, if any. */
export function captureOf(fen: string, uci: string): Target | null {
  const played = applyUci(fen, uci);
  if (!played?.move.captured) return null;
  return { type: played.move.captured, square: played.move.to as Square };
}

/**
 * The pieces a forking move hits: the same test `isFork` uses (the king,
 * anything worth more than the attacker, or anything undefended but a pawn).
 */
export function forkTargets(fen: string, uci: string): Target[] {
  if (!isFork(fen, uci)) return [];
  const played = applyUci(fen, uci)!;
  const { chess, move } = played;
  const forker = VALUE[move.promotion ?? move.piece];
  const targets: Target[] = [];
  for (const sq of attacksFrom(chess, move.to as Square)) {
    const target = chess.get(sq);
    if (!target || target.color === move.color) continue;
    const undefended = chess.attackers(sq, target.color).length === 0;
    if (target.type === 'k' || VALUE[target.type] > forker || (undefended && target.type !== 'p'))
      targets.push({ type: target.type, square: sq });
  }
  return targets;
}

/** A capture answered by a recapture on the same square: what each side took. */
export type Exchange = { took: Target; lost: Target; /** Pawns gained by the side that captured first (negative = lost). */ net: number };

export function exchangeOf(fen: string, uci: string, replyUci: string | undefined): Exchange | null {
  if (!replyUci) return null;
  const first = applyUci(fen, uci);
  if (!first?.move.captured) return null;
  const lost = captureOf(first.chess.fen(), replyUci);
  if (!lost || lost.square !== first.move.to) return null;
  const took = { type: first.move.captured, square: first.move.to as Square };
  return { took, lost, net: VALUE[took.type] - VALUE[lost.type] };
}

/**
 * Plain words for an exchange you started, to follow the move's name:
 * "takes their knight, but Qxd5 takes your bishop back: an even trade of material."
 */
export function exchangeText(replySan: string, ex: Exchange) {
  const head = `takes their ${PIECE_NAME[ex.took.type]}, but ${replySan} takes your ${PIECE_NAME[ex.lost.type]} back`;
  if (ex.net === 0) return `${head}: an even trade of material.`;
  const n = Math.abs(ex.net);
  const pawns = `${n} pawn${n === 1 ? '' : 's'}`;
  return ex.net > 0 ? `${head}, and you still come out ${pawns} up.` : `${head}: you come out about ${pawns} down.`;
}

function moveOf(fen: string, uci: string | undefined): UciMove | undefined {
  if (!uci) return undefined;
  const played = applyUci(fen, uci);
  return played ? { uci, san: played.move.san } : undefined;
}

const mateFor = (color: Color, mate: number | undefined) =>
  mate === undefined ? undefined : color === 'w' ? mate : -mate;

function standing(win: number) {
  if (win >= 85) return 'winning';
  if (win >= 65) return 'better';
  if (win >= 40) return 'about level';
  if (win >= 20) return 'worse';
  return 'struggling';
}

type Facts = Omit<Lesson, 'text'>;

function happenedText(f: Facts): string {
  const you = `You played ${f.moveNumber} ${f.played.san}`;
  const swing = `Your winning chances went from ${pct(f.winBefore)} to ${pct(f.winAfter)}.`;
  const punish = f.punish?.san;
  let what: string;

  switch (f.unit) {
    case 'allowed-mate': {
      const n = f.mateAfter ? Math.abs(f.mateAfter) : undefined;
      what = `${you}, and that allows a forced checkmate${n ? ` in ${n}` : ''}${punish ? `, starting with ${punish}` : ''}.`;
      break;
    }
    case 'missed-mate': {
      const n = f.mateBefore ? Math.abs(f.mateBefore) : undefined;
      what = `You had a forced checkmate here${n ? ` in ${n}` : ''}. ${you}, and the mate slipped away.`;
      break;
    }
    case 'hung-piece': {
      const taken = f.punish && captureOf(f.fenAfterPlayed, f.punish.uci);
      what = taken
        ? `${you}, and it left your ${nameOf(taken)} loose: ${punish} wins it.`
        : `${you}, and it left material loose${punish ? `: ${punish} wins it` : ''}.`;
      break;
    }
    case 'missed-capture': {
      const free = captureOf(f.fen, f.best.uci);
      what = free
        ? `Your opponent’s ${nameOf(free)} was there to win with ${f.best.san}. ${you} instead.`
        : `There was material to win with ${f.best.san}. ${you} instead.`;
      break;
    }
    case 'allowed-fork': {
      const hit = f.punish ? forkTargets(f.fenAfterPlayed, f.punish.uci) : [];
      what = hit.length
        ? `${you}, and ${punish} attacks ${joinTargets(hit, 'your')} at once.`
        : `${you}, and it walks into a fork${punish ? ` with ${punish}` : ''}.`;
      break;
    }
    case 'missed-fork': {
      const hit = forkTargets(f.fen, f.best.uci);
      what = hit.length
        ? `${f.best.san} would have attacked ${joinTargets(hit, 'the')} at once. ${you} instead.`
        : `${f.best.san} was a double attack. ${you} instead.`;
      break;
    }
    case 'tactic':
    case 'positional': {
      const allows = f.punish && whatItAllows(f.fenAfterPlayed, f.punish.uci);
      if (allows) what = `${you}, and that lets ${allows}`;
      else if (f.unit === 'tactic') what = `${you}. The trouble starts with ${punish ?? 'the reply'} and takes a few moves to show.`;
      else what = `${you}. Nothing is lost right away, but there was a more useful move.`;
      break;
    }
  }

  // A capture that gets recaptured is a trade, whatever the motif: say what changed hands.
  // Mates outrank material, so those keep their own words.
  const traded = !f.unit.endsWith('mate') && exchangeOf(f.fen, f.played.uci, f.punish?.uci);
  if (traded)
    what = `${you}. It ${exchangeText(punish!, traded)}${traded.net >= 0 ? ' So the material is fine; what costs you is the position after the trade.' : ''}`;

  let reply = '';
  if (f.punish && f.gameReply) {
    reply =
      f.gameReply.uci === f.punish.uci
        ? ' Your opponent found it.'
        : ` Your opponent played ${f.gameReply.san} instead, but the chance was there.`;
  }
  return `${what} ${swing}${reply}`;
}

const GOAL: Record<Unit, string> = {
  'hung-piece': 'Find a move that doesn’t leave anything free to take.',
  'missed-capture': 'Something can be won here. Find it.',
  'allowed-mate': 'Your king is the priority. Find a move that keeps it safe.',
  'missed-mate': 'There’s a forced checkmate. Find the first move.',
  'allowed-fork': 'Find a move that doesn’t let one enemy move hit two of your pieces.',
  'missed-fork': 'One move attacks two things at once. Find it.',
  tactic: 'Find a stronger move, one that doesn’t give your opponent a tactic.',
  positional: 'Find a move that keeps your position together.',
};

const FIRST_HINT: Record<Unit, string> = {
  'hung-piece': 'Before you move, ask: after this, what can my opponent capture?',
  'missed-capture': 'Look for an enemy piece with no defender, or one defended by less than it’s worth.',
  'allowed-mate': 'List every check your opponent would have after your move.',
  'missed-mate': 'Checks first. Which checks leave the king no square?',
  'allowed-fork': 'Look for squares where an enemy knight or pawn could hit two of your pieces.',
  'missed-fork': 'Find two enemy pieces one of your pieces could hit from the same square.',
  tactic: 'Look at every capture and check, yours and your opponent’s.',
  positional: 'Which of your pieces is doing the least? Start there.',
};

const TAKEAWAY: Record<Unit, string> = {
  'hung-piece': 'Before every move, ask what your opponent can take next.',
  'missed-capture': 'Captures and checks first. Count defenders before you look for a plan.',
  'allowed-mate': 'Check your king first: every enemy check, every open line toward it.',
  'missed-mate': 'When the enemy king is short of squares, look at every check.',
  'allowed-fork': 'Keep loose pieces to a minimum, and watch the squares a knight could jump to.',
  'missed-fork': 'Two undefended targets on one knight or pawn jump means look for the fork.',
  tactic: 'When the position is sharp, finish the line before you move.',
  positional: 'When there’s no tactic, improve your worst piece.',
};

function whyText(f: Facts): string {
  const best = f.best.san;
  const parts: string[] = [];

  const after = applyUci(f.fen, f.best.uci)?.chess;
  if (after?.isCheckmate()) parts.push(`${best} is checkmate.`);
  else if (f.unit === 'missed-mate' && f.mateBefore) parts.push(`${best} starts a forced checkmate in ${Math.abs(f.mateBefore)}.`);

  if (!parts.length) {
    const said = sayReasons(reasonsFor(f.fen, f.best.uci));
    if (said) parts.push(`${best} ${said.does}.${said.then}`);
  }

  // For mistakes that allowed something, confirm the threat is gone.
  if (after && f.punish && (f.unit === 'hung-piece' || f.unit === 'allowed-fork')) {
    const again = applyUci(after.fen(), f.punish.uci);
    if (!again) parts.push(`After it, ${f.punish.san} isn’t even possible.`);
    else if (f.unit === 'hung-piece' && materialWonBy(after.fen(), f.punish.uci) < 2)
      parts.push(`After it, ${f.punish.san} no longer wins anything.`);
    else if (f.unit === 'allowed-fork' && !isFork(after.fen(), f.punish.uci))
      parts.push(`After it, the fork with ${f.punish.san} no longer works.`);
  }

  parts.push(`It keeps your winning chances near ${pct(f.winBefore)}, where your game move dropped them to ${pct(f.winAfter)}.`);
  if (!parts.slice(0, -1).length) parts.unshift(`${best} is the engine’s choice.`);
  return parts.join(' ');
}

function lessonText(facts: Facts): LessonText {
  const piece = new Chess(facts.fen).get(facts.best.uci.slice(0, 2) as Square);
  return {
    setup: `Move ${facts.moveNumber.replace(/[.…]$/, '')} against ${facts.opponent}. You were ${standing(facts.winBefore)} (${pct(facts.winBefore)} winning chances).`,
    happened: happenedText(facts),
    goal: GOAL[facts.unit],
    hints: [
      FIRST_HINT[facts.unit],
      piece ? `The move is with your ${PIECE_NAME[piece.type]} on ${facts.best.uci.slice(0, 2)}.` : 'Look at your most active piece.',
    ],
    why: whyText(facts),
    takeaway: TAKEAWAY[facts.unit],
  };
}

/** Builds the lesson for one analysed move, or null when there's nothing to teach. */
export function buildLesson(game: ImportedGame, analysis: GameAnalysis, move: AnalysedMove): Lesson | null {
  if (move.color !== game.userColor) return null;
  if (move.cls !== 'mistake' && move.cls !== 'blunder') return null;
  if (!move.bestUci || move.bestUci === move.uci || !move.motif) return null;
  // Already lost: there's little to learn from the move that lost a bit more.
  if (move.winBefore < 10) return null;

  const best = moveOf(move.fenBefore, move.bestUci);
  const playedAt = applyUci(move.fenBefore, move.uci);
  if (!best || !playedAt) return null;
  const fenAfterPlayed = playedAt.chess.fen();
  const previous = analysis.moves[move.ply - 1];
  const next = analysis.moves[move.ply + 1];
  const punish = moveOf(fenAfterPlayed, analysis.evals[move.ply + 1]?.best);
  // The analysis calls a capture that gets recaptured a hanging piece. When the
  // trade is even or better, the piece wasn't really hanging: file the lesson
  // the way the analysis files a loss with no simple trick.
  const trade = exchangeOf(move.fenBefore, move.uci, punish?.uci);
  const unit: Unit =
    move.motif === 'hung-piece' && trade && trade.net >= 0 ? (move.cls === 'blunder' ? 'tactic' : 'positional') : move.motif;

  const facts: Facts = {
    id: `m:${game.id}:${move.ply}`,
    gameId: game.id,
    ply: move.ply,
    opponent: game.opponent,
    color: move.color,
    // From the position itself, so games that start from a set-up position number correctly.
    moveNumber: `${move.fenBefore.split(' ')[5] ?? Math.floor(move.ply / 2) + 1}${move.color === 'w' ? '.' : '…'}`,
    cls: move.cls,
    unit,
    fen: move.fenBefore,
    lastMove: previous ? { from: previous.uci.slice(0, 2), to: previous.uci.slice(2, 4) } : undefined,
    played: { uci: move.uci, san: move.san },
    best,
    fenAfterPlayed,
    punish,
    gameReply: next ? { uci: next.uci, san: next.san } : undefined,
    winBefore: move.winBefore,
    winAfter: move.winAfter,
    mateBefore: mateFor(move.color, analysis.evals[move.ply]?.mate),
    mateAfter: mateFor(other(move.color), analysis.evals[move.ply + 1]?.mate),
  };

  // Written when first read: a course can hold hundreds of lessons, and
  // working out the reasons for one takes a few milliseconds.
  let text: LessonText | undefined;
  return {
    ...facts,
    get text() {
      return (text ??= lessonText(facts));
    },
  };
}

/**
 * Every lesson in your analysed games: blunders first, then by how much
 * ground was lost. Moves graded inaccuracy or better are never lessons.
 */
export function collectLessons(games: ImportedGame[], analyses: Map<string, GameAnalysis>): Lesson[] {
  const lessons: Lesson[] = [];
  for (const game of games) {
    const analysis = analyses.get(game.id);
    if (!analysis) continue;
    for (const move of analysis.moves) {
      const lesson = buildLesson(game, analysis, move);
      if (lesson) lessons.push(lesson);
    }
  }
  const rank = (l: Lesson) => (l.cls === 'blunder' ? 1000 : 0) + (l.winBefore - l.winAfter);
  return lessons.sort((a, b) => rank(b) - rank(a));
}

/** Lessons by unit, in teaching order, leaving out empty units. */
export function groupByUnit(lessons: Lesson[]) {
  return UNIT_ORDER.map((unit) => ({ unit, lessons: lessons.filter((l) => l.unit === unit) })).filter(
    (g) => g.lessons.length > 0,
  );
}

/**
 * One short, checkable line about a move, for stepping through a sequence on
 * the board: what it takes, whether it checks or mates, whether it forks.
 * `mine` says whose move it is, for "your" / "their".
 */
export function describeMove(fen: string, uci: string, mine: boolean): string {
  const played = applyUci(fen, uci);
  if (!played) return '';
  const { chess, move } = played;
  const who = mine ? 'You play' : 'They play';
  const owner = mine ? 'their' : 'your';
  if (chess.isCheckmate()) return `${who} ${move.san}. Checkmate.`;
  const bits: string[] = [];
  if (move.captured) {
    bits.push(`takes ${owner} ${PIECE_NAME[move.captured]}`);
  }
  const hit = forkTargets(fen, uci);
  if (hit.length >= 2) bits.push(`hits ${joinTargets(hit, owner)} at once`);
  else if (chess.inCheck()) bits.push('with check');
  if (move.promotion) bits.push(`and promotes to a ${PIECE_NAME[move.promotion as PieceSymbol]}`);
  return `${who} ${move.san}${bits.length ? `, ${bits.join(', ')}` : ''}.`;
}

/** Points for the work done on a lesson: learning, each practice, each clean recall. */
export const POINTS = { learn: 10, practice: 5, perfect: 10 } as const;
