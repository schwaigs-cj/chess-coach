import { reasonsFor, topReasons, type Reason, type ReasonKind } from '../analysis/reasons';
import { applyUci, attacksFrom, describeSwing, isFork, materialWonBy, PIECE_NAME, VALUE } from '../analysis/tactics';
import { exchangeOf, type Exchange, type Lesson, type Unit } from '../lessons/lesson';
import { balance, bestCapture, type LineStep } from './line';

// The coach's words for a key moment, written for a 400-rated player: one idea
// per message, pieces by name, no percentages. The facts all come from the
// saved analysis (the move played, the best move, the reply that punishes it)
// and are checked on the board by `reasonsFor`; this file only words them.

export type MomentCopy = {
  ask: string;
  hints: [string, string];
  better: string;
  /** Heading for `allowed`: a missed chance reads differently from a mistake that was punished. */
  allowedLabel: string;
  allowed: string;
  /** True when the reply alone doesn't show what went wrong, so the next moves should be played out. */
  needsLine: boolean;
  lesson: string;
};

/** What a reply can do that is worth telling the player about. */
const DAMAGE = new Set<ReasonKind>(['mate', 'win', 'promote', 'fork', 'skewer', 'threat', 'mate-threat', 'pin']);

/** Reasons that already name the piece that moved, or are about the whole move. */
const ABOUT_THE_MOVE = /^(moves|gives (up )?your|gets|puts|brings|plants|develops|pushes|trades|opens|creates|gains|takes control|fights)/;

const REWORD: [RegExp, string][] = [
  [/^wins (.*) for ((?:your|their) \w+)$/, 'takes $1 in return for $2'],
  [/^forks (.*)$/, 'attacks $1 at the same time'],
  [/\b(your|their) king on [a-h][1-8]/g, '$1 king'],
  [/^threatens checkmate with .*$/, 'threatens checkmate on the next move'],
  [/^stops the threat of .*$/, 'stops their checkmate threat'],
  [/^creates a passed pawn.*$/, 'gives you a pawn that no enemy pawn can stop'],
  [/^pushes your passed pawn.*$/, 'pushes your pawn closer to becoming a queen'],
  [/^puts your rook on the open ([a-h])-file$/, 'puts your rook on the $1-file, where no pawns block it'],
  [/^puts your rook on the half-open ([a-h])-file$/, 'puts your rook on the $1-file, where your own pawns don’t block it'],
  [/^gets your rook to the seventh rank, behind the pawns$/, 'gets your rook in behind their pawns'],
  [/^(gives your \w+ more room).*$/, '$1'],
  [/^gives up your (\w+) on purpose$/, 'gives up your $1 on purpose to get something better back'],
];

const reword = (does: string) => REWORD.reduce((text, [from, to]) => text.replace(from, to), does);

/** The strongest reason. A capture that also attacks two things is one idea, so both are kept. */
function strongest(reasons: Reason[]): string | null {
  const [first, second] = topReasons(reasons, 2);
  if (!first) return null;
  if (first.kind === 'win' && second?.kind === 'fork') return `${reword(first.does)} and ${reword(second.does)}`;
  return reword(first.does);
}

/** What the player's own move does, as a sentence. Null when nothing simple applies. */
export function sayMove(fen: string, uci: string): string | null {
  const played = applyUci(fen, uci);
  if (!played) return null;
  const piece = PIECE_NAME[played.move.piece];
  if (played.chess.isCheckmate()) return `Your ${piece} gives checkmate.`;
  const does = strongest(reasonsFor(fen, uci));
  if (!does) return null;
  return ABOUT_THE_MOVE.test(does) ? `This ${does}.` : `Your ${piece} ${does}.`;
}

/** The damage an opponent's reply does, after "their knight". Null when it does none in one move. */
function damage(fen: string, uci: string): string | null {
  const played = applyUci(fen, uci);
  if (!played) return null;
  const piece = PIECE_NAME[played.move.piece];
  if (played.chess.isCheckmate()) return `their ${piece} gives checkmate`;
  const does = strongest(reasonsFor(fen, uci, false).filter((r) => DAMAGE.has(r.kind)));
  return does ? `their ${piece} ${does}` : null;
}

/**
 * Why a wrong try fails, in one sentence. `shows` = the engine's reply is what
 * the sentence is about, so it's worth drawing on the board.
 */
export function sayWrongTry(fen: string, uci: string, replyUci: string | undefined, allowsMate: boolean): { text: string; shows: boolean } {
  const played = applyUci(fen, uci);
  const vague = (text = '') => ({ text: `${text}There’s a stronger move here.`, shows: false });
  const because = (text: string) => ({ text, shows: true });
  if (!played || !replyUci) return vague();
  const fenAfter = played.chess.fen();
  const hurt = damage(fenAfter, replyUci);
  if (hurt?.endsWith('gives checkmate')) return because(`After that, ${hurt}.`);
  if (allowsMate) return because('After that, they can force checkmate.');
  const trade = exchangeOf(fen, uci, replyUci);
  if (trade) return trade.net < 0 ? because(`${sayTrade(trade)}.`) : vague('That’s an even trade. ');
  return hurt ? because(`After that, ${hurt}.`) : vague();
}

const sayTrade = (t: Exchange) =>
  `You take their ${PIECE_NAME[t.took.type]}, but they take your ${PIECE_NAME[t.lost.type]} back`;

const HINT: Record<Unit, string> = {
  'hung-piece': 'Find a move that leaves nothing free to take.',
  'missed-capture': 'One of their pieces isn’t safe. Can you find it?',
  'allowed-mate': 'Keep your king safe first. Which checks could they play next?',
  'missed-mate': 'You can force checkmate here. Look at your checks.',
  'allowed-fork': 'Your move let them attack two pieces at once. Find one that doesn’t.',
  'missed-fork': 'One of your pieces can attack two things at once. Which one?',
  tactic: 'Look at every check and capture, for you and for them.',
  positional: 'Which of your pieces could be doing more?',
};

const LESSON: Record<Unit, string> = {
  'hung-piece': 'Before you move, check what your opponent can take.',
  'missed-capture': 'Look for pieces you can take before anything else.',
  'allowed-mate': 'Before you move, check that your king is safe.',
  'missed-mate': 'When their king is short of squares, look at every check.',
  'allowed-fork': 'Watch for one move that attacks two of your pieces.',
  'missed-fork': 'Look for one move that attacks two things at once.',
  tactic: 'Look at every check and capture before you move.',
  positional: 'Before you move, ask what your opponent will do next.',
};

const MISSED: Partial<Record<Unit, string>> = {
  'missed-mate': 'You could have forced checkmate. This move let that go.',
  'missed-capture': 'You could have won something here. This move let that go.',
  'missed-fork': 'You could have attacked two things at once. This move let that go.',
};

/** The reply that forks the player, from the pieces it attacks. Said even when the pieces were already under attack. */
function sayFork(l: Lesson): string | null {
  const played = l.punish && applyUci(l.fenAfterPlayed, l.punish.uci);
  if (!played || !isFork(l.fenAfterPlayed, l.punish!.uci)) return null;
  const { chess, move } = played;
  const own = VALUE[move.promotion ?? move.piece];
  const hit = attacksFrom(chess, move.to)
    .map((sq) => chess.get(sq))
    .filter((p) => p?.color === l.color && p.type !== 'p')
    .sort((a, b) => VALUE[b!.type] - VALUE[a!.type])
    .map((p) => PIECE_NAME[p!.type]);
  if (hit.length < 2 || own >= VALUE.k) return null;
  const [first, second] = hit;
  return `their ${PIECE_NAME[move.piece]} attacks your ${first === second ? `two ${first}s` : `${first} and ${second}`} at the same time`;
}

/**
 * What the moment is really about. The analysis files small losses under
 * "positional", so when the board shows something was taken, or could have
 * been, the lesson follows the board.
 */
function topicOf(l: Lesson): Unit {
  if (l.unit !== 'positional' && l.unit !== 'tactic') return l.unit;
  const hurt = l.punish ? damage(l.fenAfterPlayed, l.punish.uci) : null;
  if (hurt?.includes('at the same time')) return 'allowed-fork';
  if (hurt && / (wins|takes) /.test(hurt)) return 'hung-piece';
  if (!hurt && reasonsFor(l.fen, l.best.uci).some((r) => r.kind === 'win' && r.does.startsWith('wins'))) return 'missed-capture';
  return l.unit;
}

/** Whether the reply that punished the game move is harmless after the better one. */
function threatGone(l: Lesson): boolean {
  if (!l.punish || (l.unit !== 'allowed-fork' && l.unit !== 'hung-piece')) return false;
  const played = applyUci(l.fen, l.best.uci)?.chess;
  // A check only puts the threat off for a move, so it proves nothing.
  if (!played || played.inCheck()) return false;
  const after = played.fen();
  if (!applyUci(after, l.punish.uci)) return true;
  return l.unit === 'allowed-fork' ? !isFork(after, l.punish.uci) : materialWonBy(after, l.punish.uci) < 2;
}

function sayAllowed(l: Lesson, topic: Unit): { text: string; needsLine: boolean } {
  const missed = MISSED[topic];
  if (missed) return { text: missed, needsLine: false };
  const hurt = l.punish ? damage(l.fenAfterPlayed, l.punish.uci) : null;
  if (hurt?.endsWith('gives checkmate')) return { text: `Now ${hurt}.`, needsLine: false };
  if (l.unit === 'allowed-mate') return { text: 'Now they can force checkmate, whatever you do.', needsLine: false };
  const trade = exchangeOf(l.fen, l.played.uci, l.punish?.uci);
  if (trade)
    return trade.net < 0
      ? { text: `${sayTrade(trade)}. That costs you more than you won.`, needsLine: false }
      : { text: 'The trade was even, but it left you with a harder game.', needsLine: true };
  const fork = topic === 'allowed-fork' && !hurt?.includes('at the same time') ? sayFork(l) : null;
  if (fork ?? hurt) return { text: `Now ${fork ?? hurt}.`, needsLine: false };
  // Nothing simple to point at. Say only what the drop in chances proves until the next moves are played out.
  return { text: 'This move made the game harder for you.', needsLine: true };
}

export function momentCopy(l: Lesson): MomentCopy {
  const piece = applyUci(l.fen, l.best.uci)?.move.piece ?? 'p';
  const topic = topicOf(l);
  const allowed = sayAllowed(l, topic);
  let better = sayMove(l.fen, l.best.uci);
  if (l.unit === 'missed-mate' && !better?.endsWith('checkmate.'))
    better = `Your ${PIECE_NAME[piece]} starts a forced checkmate.`;
  else if (threatGone(l)) better = `${better ?? 'This keeps your pieces safe.'} Their threat is gone.`;
  const traded = !MISSED[topic] && exchangeOf(l.fen, l.played.uci, l.punish?.uci);
  return {
    ask: `You played ${l.played.san} here. Can you find something better?`,
    hints: [HINT[MISSED[topic] ? topic : l.unit], `Try your ${PIECE_NAME[piece]}. It’s lit up on the board.`],
    better: better ?? 'This keeps your position strong. Its point takes a few moves to show.',
    allowedLabel: MISSED[topic] ? 'What you missed' : 'What your move allowed',
    allowed: allowed.text,
    needsLine: allowed.needsLine,
    lesson: traded && l.unit !== 'allowed-mate' ? 'Before you trade, check who it helps.' : LESSON[topic],
  };
}

/**
 * What the next few engine moves cost the player, when they show something the
 * first reply didn't: checkmate, or material lost once the captures stop.
 * A capture still to come at the end of the line is counted, so half a trade
 * isn't called a loss. Null when the line shows neither.
 */
export function sayLine(l: Lesson, steps: LineStep[]): string | null {
  const last = steps[steps.length - 1];
  if (!last) return null;
  if (last.mate && last.color !== l.color) return 'A few moves later, they have checkmate.';
  const mine = last.color !== l.color;
  const pending = bestCapture(last.fenAfter);
  const lost = balance(l.fen, l.color) - balance(last.fenAfter, l.color);
  if (lost - (mine ? pending : 0) > 0)
    return `A few moves later, you’ve lost ${describeSwing(l.fen, last.fenAfter, l.color === 'w' ? 'b' : 'w')}.`;
  return !mine && lost + pending > 0 ? 'A few moves later, they can take something of yours.' : null;
}
