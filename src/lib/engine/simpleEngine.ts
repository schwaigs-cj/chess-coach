import { Chess, type Move } from 'chess.js';
import type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

// Placeholder bot: two-ply alpha-beta search on material plus a small pull
// toward the centre. Beginner strength. Replaced by Stockfish in the next phase.

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 } as const;
const MATE = 100_000;

function centre(square: string) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  return 6 - (Math.abs(file - 3.5) + Math.abs(rank - 3.5));
}

/** Static score from White's point of view. */
function staticEval(chess: Chess) {
  let score = 0;
  for (const row of chess.board())
    for (const p of row) {
      if (!p) continue;
      const v = VALUE[p.type] + (p.type === 'k' ? 0 : centre(p.square) * 4);
      score += p.color === 'w' ? v : -v;
    }
  return score;
}

/** Negamax: score from the side to move's point of view. */
function search(chess: Chess, depth: number, alpha: number, beta: number): number {
  if (chess.isCheckmate()) return -MATE - depth;
  if (chess.isDraw() || chess.isStalemate()) return 0;
  if (depth === 0) return chess.turn() === 'w' ? staticEval(chess) : -staticEval(chess);
  for (const move of orderedMoves(chess)) {
    chess.move(move);
    const score = -search(chess, depth - 1, -beta, -alpha);
    chess.undo();
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
}

function orderedMoves(chess: Chess): Move[] {
  return chess
    .moves({ verbose: true })
    .sort((a, b) => (b.captured ? VALUE[b.captured] : 0) - (a.captured ? VALUE[a.captured] : 0));
}

function pick(fen: string, depth: number): { move: Move | null; score: number } {
  const chess = new Chess(fen);
  let best: Move | null = null;
  let bestScore = -Infinity;
  for (const move of orderedMoves(chess)) {
    chess.move(move);
    // Small random jitter so the bot doesn't play the same game every time.
    const score = -search(chess, depth - 1, -Infinity, Infinity) + Math.random() * 12;
    chess.undo();
    if (score > bestScore) {
      bestScore = score;
      best = move;
    }
  }
  return { move: best, score: best ? bestScore : 0 };
}

const toEngineMove = (m: Move): EngineMove => ({ from: m.from, to: m.to, promotion: m.promotion });

/** Let the UI paint before a synchronous search blocks the thread. */
const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class SimpleEngine implements Engine {
  readonly name = 'Built-in bot';

  async bestMove(fen: string, options?: EngineOptions) {
    await nextTick();
    const { move } = pick(fen, options?.depth ?? 2);
    return move ? toEngineMove(move) : null;
  }

  async evaluate(fen: string, options?: EngineOptions): Promise<Evaluation> {
    await nextTick();
    const { move, score } = pick(fen, options?.depth ?? 2);
    const white = new Chess(fen).turn() === 'w' ? score : -score;
    return { scoreCp: Math.round(white), bestMove: move ? toEngineMove(move) : undefined };
  }

  dispose() {}
}
