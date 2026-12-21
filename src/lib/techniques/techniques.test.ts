import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { ENDGAMES } from '../endgames';
import { applyCoachMove, boxOf, coachMove, defenderMoves, fromFen, inCheck, keyOf, randomStart, squareName, toFen, type BoxPosition } from './boxMate';
import { Demo, type Frame } from './demo';
import { TECHNIQUES } from './techniques';

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
}

/** Plays the coach against a king that moves at random, returning moves to mate or -1. */
function againstRandom(start: BoxPosition, rand: () => number, limit = 60) {
  let pos = start;
  const seen = new Set<string>();
  for (let moves = 1; moves <= limit; moves++) {
    const m = coachMove(pos, seen);
    if (!m) return -1;
    pos = applyCoachMove(pos, m);
    seen.add(keyOf(pos));
    const replies = defenderMoves(pos);
    if (replies.length === 0) return inCheck(pos) ? moves : -1;
    const to = replies[Math.floor(rand() * replies.length)];
    if (pos.pieces.some((p) => p.sq === to)) return -1; // Lost a piece.
    pos = { ...pos, dk: to, toMove: 'attacker' };
  }
  return -1;
}

function playDemo(demo: Demo) {
  const frames: Frame[] = [];
  for (let f = demo.next(); f; f = demo.next()) {
    frames.push(f);
    if (f.end || frames.length > 140) break;
  }
  return frames;
}

describe('the box', () => {
  it('is the side of the rook’s lines the king is on', () => {
    // Rook on d1 cuts the king on e5 off to the e–h files (32 squares), less
    // the six squares White's king on f1 covers: e1, f1, g1, e2, f2, g2.
    const pos = fromFen('8/8/8/4k3/8/8/8/3R1K2 w - - 0 1')!;
    const box = boxOf(pos).map(squareName);
    expect(box).toContain('h8');
    expect(box).not.toContain('d5');
    expect(box).not.toContain('c5');
    expect(box).not.toContain('f2');
    expect(box.length).toBe(32 - 6);
  });

  it('reads and writes positions', () => {
    for (const t of TECHNIQUES) expect(toFen(fromFen(t.startFen)!)).toBe(t.startFen);
    expect(fromFen('8/8/8/4k3/8/8/4P3/R3K3 w - - 0 1')).toBeNull(); // A pawn isn't a basic mate.
  });
});

// Playing out 25 whole games takes a few seconds, and longer on CI machines.
const MANY_GAMES_MS = 30_000;

describe.each(TECHNIQUES)('$title', (technique) => {
  it('has a drill to practise it', () => {
    const drill = ENDGAMES.find((e) => e.id === technique.endgameId);
    expect(drill?.fen).toBe(technique.startFen);
  });

  it('mates from its own start position with legal moves and words for each', () => {
    const frames = playDemo(new Demo(technique, fromFen(technique.startFen)!));
    const last = frames[frames.length - 1];
    expect(last.end).toBe('mate');
    expect(new Chess(last.fen).isCheckmate()).toBe(true);
    for (const f of frames) {
      expect(f.text).not.toMatch(/undefined|NaN/);
      if (f.who === 'coach') expect(technique.recipe[f.step!]).toBeDefined();
    }
  });

  it('mates from any position against a stubborn king', () => {
    const rand = seeded(11);
    for (let i = 0; i < 25; i++) {
      const start = randomStart(technique.pieces, i % 2 ? 'b' : 'w', rand);
      const frames = playDemo(new Demo(technique, start));
      expect(frames[frames.length - 1].end, toFen(start)).toBe('mate');
      expect(frames.length, toFen(start)).toBeLessThanOrEqual(2 * 50);
    }
  }, MANY_GAMES_MS);

  it('mates from any position against a king that moves at random, without stalemate', () => {
    const rand = seeded(5);
    for (let i = 0; i < 25; i++) {
      const start = randomStart(technique.pieces, 'w', rand);
      expect(againstRandom(start, rand), toFen(start)).toBeGreaterThan(0);
    }
  }, MANY_GAMES_MS);
});
