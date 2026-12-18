import { Chess, type Color, type Move } from 'chess.js';
import type { Evaluation } from '../engine';
import { winPercent } from '../analysis/math';

// "Play it out": during a game review the player can leave the game and try
// their own moves from any position, for both sides, to see how another idea
// would have gone. A variation starts at one position of the game (`root`)
// and holds the moves tried from there. Stepping back and playing a different
// move replaces everything after that point, like any analysis board.

export type VariationMove = {
  san: string;
  uci: string;
  from: string;
  to: string;
  color: Color;
  fenBefore: string;
  fenAfter: string;
};

export type Variation = {
  /** Game ply the variation branches from: 0 is the start position. */
  root: number;
  rootFen: string;
  moves: VariationMove[];
  /** How many of `moves` are on the board: 0 shows the root position. */
  at: number;
};

export function startVariation(root: number, rootFen: string): Variation {
  return { root, rootFen, moves: [], at: 0 };
}

/** The position on the board right now. */
export function variationFen(v: Variation) {
  return v.at === 0 ? v.rootFen : v.moves[v.at - 1].fenAfter;
}

/**
 * Plays a move (UCI like e2e4, or a from/to object) where the variation is
 * now. If it is the next move already stored, this only steps forward, so the
 * rest of the line is kept. Returns null for an illegal move.
 */
export function playVariationMove(
  v: Variation,
  move: string | { from: string; to: string; promotion?: string },
): Variation | null {
  const want = typeof move === 'string' ? move : move.from + move.to + (move.promotion ?? '');
  const next = v.moves[v.at];
  if (next && (next.uci === want || (want.length === 4 && next.uci.slice(0, 4) === want && next.uci.length === 5)))
    return { ...v, at: v.at + 1 };
  const chess = new Chess(variationFen(v));
  let played: Move;
  try {
    played = chess.move({ from: want.slice(0, 2), to: want.slice(2, 4), promotion: want[4] ?? 'q' });
  } catch {
    return null;
  }
  const step: VariationMove = {
    san: played.san,
    uci: played.from + played.to + (played.promotion ?? ''),
    from: played.from,
    to: played.to,
    color: played.color,
    fenBefore: played.before,
    fenAfter: played.after,
  };
  return { ...v, moves: [...v.moves.slice(0, v.at), step], at: v.at + 1 };
}

export function stepVariation(v: Variation, by: number): Variation {
  return { ...v, at: Math.max(0, Math.min(v.moves.length, v.at + by)) };
}

/** Each move with the number a player would write before it: "14.", "14…" or nothing. */
export function variationTokens(v: Variation) {
  const [, turn, , , , full] = v.rootFen.split(' ');
  let number = Number(full) || 1;
  let white = turn !== 'b';
  return v.moves.map((m, i) => {
    const prefix = white ? `${number}. ` : i === 0 ? `${number}… ` : '';
    if (!white) number += 1;
    white = !white;
    return { text: prefix + m.san, at: i + 1 };
  });
}

/** The moves as a player would write them, numbered from the root position: "14. Nc6 Bxf3 15. gxf3". */
export function variationText(v: Variation) {
  return variationTokens(v)
    .map((t) => t.text)
    .join(' ');
}

/** An engine evaluation as White's winning chances (0-100), the same scale as the review's eval bar. */
export function evaluationWin(e: Evaluation) {
  if (e.mateIn !== undefined) return e.mateIn > 0 ? 100 : 0;
  return winPercent({ cp: e.scoreCp });
}

/** The win chance for a finished position, or null when the game goes on. */
export function finishedWin(fen: string): number | null {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 0 : 100;
  if (chess.isGameOver()) return 50;
  return null;
}

/** One short sentence on where the explored position stands, for the player. */
export function standing(fen: string, whiteWin: number | null, userColor: Color) {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) return chess.turn() === userColor ? 'Checkmate. You lose this line.' : 'Checkmate. You win this line.';
  if (chess.isGameOver()) return 'The game ends in a draw here.';
  if (whiteWin === null) return 'Checking the position…';
  const mine = Math.round(userColor === 'w' ? whiteWin : 100 - whiteWin);
  return `Your winning chances here: about ${mine}%.`;
}
