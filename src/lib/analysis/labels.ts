import type { Color } from 'chess.js';
import { OPENINGS } from '../openings/library';
import { theme } from '../theme';
import { applyUci, materialWonBy, VALUE } from './tactics';
import type { AnalysedMove, GameAnalysis } from './types';

// Review labels: a richer, friendlier grade for every move, the kind players
// know from game reviews on the big chess sites. They are worked out from a
// finished analysis on the fly, so games analysed before labels existed get
// them too, with no new engine work.
//
// The engine grade (`cls`) still drives stats and the coach; labels are for
// the review screen.

export type MoveLabel =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

/** Best to worst, the order the review summary lists them in. */
export const LABEL_ORDER: MoveLabel[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

export const LABEL_INFO: Record<MoveLabel, { name: string; symbol: string; color: string; meaning: string }> = {
  brilliant: { name: 'Brilliant', symbol: '!!', color: theme.label.brilliant, meaning: 'A strong sacrifice' },
  great: { name: 'Great', symbol: '!', color: theme.label.great, meaning: 'Found the move that punishes a mistake' },
  best: { name: 'Best', symbol: '★', color: theme.grade.best, meaning: "The engine's top choice" },
  excellent: { name: 'Excellent', symbol: '✓', color: theme.label.excellent, meaning: 'Almost as good as the best move' },
  good: { name: 'Good', symbol: '✓', color: theme.grade.good, meaning: 'A sound move' },
  book: { name: 'Book', symbol: '≡', color: theme.label.book, meaning: 'A standard opening move' },
  inaccuracy: { name: 'Inaccuracy', symbol: '?!', color: theme.grade.inaccuracy, meaning: 'Slightly imprecise' },
  mistake: { name: 'Mistake', symbol: '?', color: theme.grade.mistake, meaning: 'Gives away a real share of the game' },
  miss: { name: 'Miss', symbol: '✕', color: theme.label.miss, meaning: 'Let a winning chance slip' },
  blunder: { name: 'Blunder', symbol: '??', color: theme.grade.blunder, meaning: 'Throws away a big part of the game' },
};

/** Labels worth colouring in the move list; the rest stay plain so the list reads calmly. */
export const LOUD_LABELS = new Set<MoveLabel>(['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder']);

/** Winning chances (0-100) a move may give away and still count as best-quality play. */
const NEAR_BEST = 2;

/** Every opening line in the library, as space-separated move prefixes. */
const BOOK = (() => {
  const prefixes = new Set<string>();
  for (const line of OPENINGS) {
    const moves = line.moves.split(' ');
    for (let i = 1; i <= moves.length; i++) prefixes.add(moves.slice(0, i).join(' '));
  }
  return prefixes;
})();

/**
 * Material the moved piece can be won for after the move, in pawns, net of
 * anything the move itself captured. 2 or more means a real sacrifice.
 */
export function sacrificed(fenBefore: string, uci: string) {
  const played = applyUci(fenBefore, uci);
  if (!played) return 0;
  const { chess, move } = played;
  if (chess.isCheck() && chess.moves().length === 0) return 0;
  const gained = move.captured ? VALUE[move.captured] : 0;
  const fenAfter = chess.fen();
  let worst = 0;
  for (const reply of chess.moves({ verbose: true })) {
    if (!reply.captured || reply.to !== move.to) continue;
    worst = Math.max(worst, materialWonBy(fenAfter, reply.from + reply.to + (reply.promotion ?? '')));
  }
  // A capture that only trades back what was just taken is not a sacrifice.
  return Math.max(0, worst - gained);
}

const isBad = (move: AnalysedMove | undefined) => move?.cls === 'mistake' || move?.cls === 'blunder';

function labelOf(move: AnalysedMove, previous: AnalysedMove | undefined, inBook: boolean): MoveLabel {
  const playedBest = move.bestUci !== undefined && move.uci === move.bestUci;
  const nearBest = move.loss < NEAR_BEST;

  if (inBook && nearBest) return 'book';

  if (move.cls === 'mistake' || move.cls === 'blunder') {
    // Missing a win you had is a different lesson from walking into trouble.
    if (move.motif === 'missed-mate' || move.motif === 'missed-capture' || move.motif === 'missed-fork') return 'miss';
    if (isBad(previous) && (move.motif === 'tactic' || move.motif === 'positional') && move.winAfter >= 30) return 'miss';
    return move.cls;
  }
  if (move.cls === 'inaccuracy') return 'inaccuracy';

  if (nearBest && move.winBefore < 95 && move.winAfter >= 45 && sacrificed(move.fenBefore, move.uci) >= 2)
    return 'brilliant';

  if (playedBest && isBad(previous)) {
    const capture = applyUci(move.fenBefore, move.uci)?.move.captured;
    // Taking a piece that was simply left hanging is best, not great.
    if (!capture) return 'great';
  }

  if (playedBest) return 'best';
  return nearBest ? 'excellent' : 'good';
}

/** One label per move, in game order. */
export function labelMoves(analysis: Pick<GameAnalysis, 'moves'>): MoveLabel[] {
  const sans: string[] = [];
  let inBook = true;
  return analysis.moves.map((move, i) => {
    sans.push(move.san);
    inBook = inBook && BOOK.has(sans.join(' '));
    return labelOf(move, analysis.moves[i - 1], inBook);
  });
}

export type LabelCounts = Record<MoveLabel, number>;

export function countLabels(analysis: Pick<GameAnalysis, 'moves'>, labels: MoveLabel[], color: Color): LabelCounts {
  const counts = Object.fromEntries(LABEL_ORDER.map((l) => [l, 0])) as LabelCounts;
  analysis.moves.forEach((move, i) => {
    if (move.color === color) counts[labels[i]]++;
  });
  return counts;
}

/** A sentence for labels the engine grade alone doesn't explain. */
export function explainLabel(label: MoveLabel, move: AnalysedMove): string | null {
  switch (label) {
    case 'brilliant':
      return `${move.san} gives up material on purpose, and it works.`;
    case 'great':
      return `${move.san} is the move that punishes your opponent's last mistake.`;
    case 'book':
      return `${move.san} is standard opening theory.`;
    default:
      return null;
  }
}
