// The "Show me" walk-through: the coach plays the technique from a position,
// the lone king answers, and each frame says what happened and why.

import { Chess } from 'chess.js';
import {
  applyCoachMove,
  boxOf,
  coachMove,
  defenderMoves,
  inCheck,
  keyOf,
  squareName,
  toFen,
  type BoxPosition,
} from './boxMate';
import { explain, recipeIndex, type Technique } from './techniques';

export type Frame = {
  fen: string;
  /** The box, as square names, to tint on the board. */
  box: string[];
  lastMove?: { from: string; to: string };
  who: 'start' | 'coach' | 'king';
  text: string;
  /** Which recipe step the coach's move was, for the coach's frames. */
  step?: number;
  /** Set on the last frame: mate, or (shouldn't happen) no way on. */
  end?: 'mate' | 'stuck';
};

const edgeDistance = (sq: number) => Math.min(sq & 7, 7 - (sq & 7), sq >> 3, 7 - (sq >> 3));

/**
 * The lone king's reply: keep as much room as it can and stay away from the
 * edge, the way a stubborn defender would.
 */
export function kingReply(pos: BoxPosition): number | null {
  let best: number | null = null;
  let bestScore = -Infinity;
  for (const t of defenderMoves(pos)) {
    const after: BoxPosition = { ...pos, dk: t, pieces: pos.pieces.filter((p) => p.sq !== t), toMove: 'attacker' };
    const score = boxOf(after).length * 10 + edgeDistance(t) * 3 - (t % 7) * 0.001;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

const names = (squares: number[]) => squares.map(squareName);
const sanOf = (fen: string, from: number, to: number) => {
  try {
    return new Chess(fen).move({ from: squareName(from), to: squareName(to) }).san;
  } catch {
    return squareName(from) + squareName(to);
  }
};

export function startFrame(pos: BoxPosition, intro: string): Frame {
  return { fen: toFen(pos), box: names(boxOf(pos)), who: 'start', text: intro };
}

/** A running walk-through. Frames are worked out one at a time, as needed. */
export class Demo {
  pos: BoxPosition;
  private seen = new Set<string>();

  constructor(
    private technique: Technique,
    start: BoxPosition,
  ) {
    this.pos = start;
    this.seen.add(keyOf(start));
  }

  /** The next frame, or null once it's mate. */
  next(): Frame | null {
    const pos = this.pos;
    if (pos.toMove === 'defender') {
      const to = kingReply(pos);
      if (to === null) return null;
      const fen = toFen(pos);
      const san = sanOf(fen, pos.dk, to);
      const after: BoxPosition = { ...pos, dk: to, pieces: pos.pieces.filter((p) => p.sq !== to), toMove: 'attacker' };
      this.pos = after;
      this.seen.add(keyOf(after));
      return {
        fen: toFen(after),
        box: names(boxOf(after)),
        lastMove: { from: squareName(pos.dk), to: squareName(to) },
        who: 'king',
        text: `The king answers ${san}, staying as close to the middle as it can.`,
      };
    }
    const move = coachMove(pos, this.seen);
    if (!move) return null;
    const fen = toFen(pos);
    const san = sanOf(fen, move.from, move.to);
    const after = applyCoachMove(pos, move);
    this.pos = after;
    this.seen.add(keyOf(after));
    const mate = defenderMoves(after).length === 0 && inCheck(after);
    return {
      fen: toFen(after),
      box: names(boxOf(after)),
      lastMove: { from: squareName(move.from), to: squareName(move.to) },
      who: 'coach',
      text: explain(this.technique, move, san),
      step: recipeIndex(this.technique, move.kind),
      end: mate ? 'mate' : undefined,
    };
  }
}
