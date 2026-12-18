import { Chess } from 'chess.js';
import type { Engine } from '../engine';
import { winPercentFor } from './math';
import type { AnalysedMove } from './types';

/** A different move still counts if it keeps this close (in winning chances) to the engine's choice. */
export const RETRY_TOLERANCE = 5;

/**
 * Second opinion on a retry that isn't the engine's top move: asks the engine
 * about the position after it and accepts it when it keeps nearly all of the
 * winning chances the player had before the original slip.
 */
export function makeJudge(engine: Engine, move: Pick<AnalysedMove, 'color' | 'winBefore'>) {
  return async function judge(fenAfter: string) {
    const after = new Chess(fenAfter);
    if (after.isCheckmate()) return true;
    if (after.isGameOver()) return move.winBefore <= 50 + RETRY_TOLERANCE;
    const verdict = await engine.evaluate(fenAfter, { depth: 12 });
    const win = winPercentFor(move.color, { cp: verdict.scoreCp, mate: verdict.mateIn });
    return move.winBefore - win < RETRY_TOLERANCE;
  };
}
