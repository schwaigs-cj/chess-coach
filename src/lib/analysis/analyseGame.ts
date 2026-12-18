import { Chess, type Color } from 'chess.js';
import { classify, mean, moveAccuracy, winPercentFor } from './math';
import { isFork, materialWonBy, phaseOf, sanOf } from './tactics';
import type {
  AnalysedMove,
  Evaluate,
  GameAnalysis,
  Motif,
  MoveClass,
  PositionEval,
  SideCounts,
} from './types';

/** Pawns of material that must be at stake before a capture counts as "winning a piece". */
const PIECE_AT_STAKE = 2;

const emptyCounts = (): SideCounts => ({ best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 });

/** Clock readings after each move, in ms, when the game record has them for every move. */
export function parseClocks(pgn: string, moveCount: number): number[] | null {
  const clocks = [...pgn.matchAll(/%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)/g)].map(
    (m) => (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000,
  );
  return clocks.length === moveCount && moveCount > 0 ? clocks : null;
}

/** Starting time and increment in ms, from a header like [TimeControl "600+5"]. */
export function parseTimeControl(pgn: string) {
  const raw = pgn.match(/\[TimeControl "(\d+)(?:\+(\d+))?"\]/);
  return raw ? { baseMs: Number(raw[1]) * 1000, incrementMs: Number(raw[2] ?? 0) * 1000 } : null;
}

function terminalEval(chess: Chess): PositionEval | null {
  if (chess.isCheckmate()) return { cp: chess.turn() === 'w' ? -10_000 : 10_000 };
  if (chess.isGameOver()) return { cp: 0 };
  return null;
}

/** Positive when the mate in `evaluation` is being delivered by `color`. */
const mateFor = (color: Color, evaluation: PositionEval) =>
  evaluation.mate === undefined ? 0 : color === 'w' ? evaluation.mate : -evaluation.mate;

function motifOf(
  cls: MoveClass,
  color: Color,
  fenBefore: string,
  fenAfter: string,
  playedUci: string,
  before: PositionEval,
  after: PositionEval,
): Motif {
  // Mates first: they outrank everything else.
  if (mateFor(color, after) < 0 && mateFor(color, before) >= 0) return 'allowed-mate';
  if (mateFor(color, before) > 0 && mateFor(color, after) <= 0) return 'missed-mate';

  const punish = after.best;
  if (punish && materialWonBy(fenAfter, punish) >= PIECE_AT_STAKE) return 'hung-piece';
  if (before.best && before.best !== playedUci && materialWonBy(fenBefore, before.best) >= PIECE_AT_STAKE)
    return 'missed-capture';
  if (punish && isFork(fenAfter, punish)) return 'allowed-fork';
  if (before.best && before.best !== playedUci && isFork(fenBefore, before.best)) return 'missed-fork';
  return cls === 'blunder' ? 'tactic' : 'positional';
}

type Options = {
  gameId: string;
  depth: number;
  onProgress?: (done: number, total: number) => void;
  /** Checked between positions; return true to abandon the analysis. */
  cancelled?: () => boolean;
};

/**
 * Scores every position in a game and grades every move. Returns null if the
 * game record can't be read or the analysis was cancelled.
 */
export async function analyseGame(pgn: string, evaluate: Evaluate, options: Options): Promise<GameAnalysis | null> {
  const game = new Chess();
  try {
    game.loadPgn(pgn);
  } catch {
    return null;
  }
  const history = game.history({ verbose: true });
  if (history.length === 0) return null;

  const fens = [history[0].before, ...history.map((m) => m.after)];
  const evals: PositionEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (options.cancelled?.()) return null;
    evals.push(terminalEval(new Chess(fens[i])) ?? (await evaluate(fens[i])));
    options.onProgress?.(i + 1, fens.length);
  }

  const clocks = parseClocks(pgn, history.length);
  const timeControl = parseTimeControl(pgn);

  const moves: AnalysedMove[] = history.map((move, ply) => {
    const before = evals[ply];
    const after = evals[ply + 1];
    const winBefore = winPercentFor(move.color, before);
    const winAfter = winPercentFor(move.color, after);
    const loss = Math.max(0, winBefore - winAfter);
    const uci = move.from + move.to + (move.promotion ?? '');
    const cls = classify(loss, uci === before.best);
    const bad = cls === 'mistake' || cls === 'blunder';

    const analysed: AnalysedMove = {
      ply,
      color: move.color,
      san: move.san,
      uci,
      fenBefore: move.before,
      winBefore,
      winAfter,
      loss,
      cls,
      phase: phaseOf(move.before, ply),
      bestUci: before.best,
      bestSan: sanOf(move.before, before.best),
    };
    if (bad) {
      analysed.motif = motifOf(cls, move.color, move.before, move.after, uci, before, after);
      analysed.punishSan = sanOf(move.after, after.best);
    }
    if (clocks) {
      analysed.clockMs = clocks[ply];
      // Time spent = previous reading for this side, minus this one, plus the increment gained.
      const previous = ply >= 2 ? clocks[ply - 2] : timeControl?.baseMs;
      if (previous !== undefined) {
        analysed.spentMs = Math.max(0, previous - clocks[ply] + (timeControl?.incrementMs ?? 0));
      }
    }
    return analysed;
  });

  const counts = { w: emptyCounts(), b: emptyCounts() };
  for (const move of moves) counts[move.color][move.cls]++;
  const accuracyOf = (color: Color) =>
    mean(moves.filter((m) => m.color === color).map((m) => moveAccuracy(m.winBefore, m.winAfter)));

  return {
    gameId: options.gameId,
    depth: options.depth,
    analysedAt: Date.now(),
    evals,
    moves,
    accuracy: { w: accuracyOf('w'), b: accuracyOf('b') },
    counts,
    baseMs: timeControl?.baseMs,
  };
}
