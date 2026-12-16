import type { Color } from 'chess.js';
import type { MoveClass, PositionEval } from './types';

// Evaluations are turned into winning chances before anything else, because a
// one-pawn slip matters far more in an equal game than when already a queen up.
// The curve and the accuracy formula are the ones Lichess publishes.

/** White's winning chances, 0-100. */
export function winPercent(evaluation: PositionEval) {
  const cp = Math.max(-10_000, Math.min(10_000, evaluation.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function winPercentFor(color: Color, evaluation: PositionEval) {
  const white = winPercent(evaluation);
  return color === 'w' ? white : 100 - white;
}

/** 0-100 score for a single move from the winning chances before and after it. */
export function moveAccuracy(winBefore: number, winAfter: number) {
  if (winAfter >= winBefore) return 100;
  const raw = 103.1668 * Math.exp(-0.04354 * (winBefore - winAfter)) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

export const THRESHOLD = { inaccuracy: 5, mistake: 10, blunder: 20 };

export function classify(loss: number, playedBest: boolean): MoveClass {
  if (loss >= THRESHOLD.blunder) return 'blunder';
  if (loss >= THRESHOLD.mistake) return 'mistake';
  if (loss >= THRESHOLD.inaccuracy) return 'inaccuracy';
  return playedBest ? 'best' : 'good';
}

export const mean = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
