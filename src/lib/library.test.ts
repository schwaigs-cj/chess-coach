import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENDGAMES } from './endgames';
import { linesFor, OPENINGS } from './openings/library';
import { startStockfish } from './testing/nodeStockfish';
import { nextCard, queue } from './train/srs';
import { dayKey, lastWeek, streak } from './train/log';

let engine: Awaited<ReturnType<typeof startStockfish>>;
beforeAll(async () => {
  engine = await startStockfish(16);
});
afterAll(() => engine.stop());

describe('opening library', () => {
  it('has unique ids', () => {
    expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
  });

  it.each(OPENINGS)('$id is legal, written in standard notation, and sound', async (line) => {
    const chess = new Chess();
    for (const san of line.moves.split(' ')) {
      const move = chess.move(san); // Throws on an illegal move.
      expect(move.san).toBe(san);
    }
    // The learner should come out of the line no worse than slightly behind.
    const { cp } = await engine.evaluate(chess.fen());
    const forLearner = line.side === 'w' ? cp : -cp;
    expect(forLearner).toBeGreaterThan(-90);
  }, 30_000);

  it('matches lines to families from the player\'s games', () => {
    expect(linesFor('Sicilian Defense', 'w').map((l) => l.id)).toEqual(['alapin']);
    expect(linesFor('Queens Gambit', 'b').map((l) => l.id)).toEqual(['qgd-black']);
    expect(linesFor('Italian Game', 'w').length).toBe(3);
    expect(linesFor('Unknown opening', 'w')).toEqual([]);
  });
});

describe('endgame drills', () => {
  it.each(ENDGAMES)('$id is really a $goal', async (endgame) => {
    const chess = new Chess(endgame.fen); // Throws on a bad position.
    expect(chess.isGameOver()).toBe(false);
    const { cp } = await engine.evaluate(endgame.fen);
    const forLearner = chess.turn() === 'w' ? cp : -cp;
    if (endgame.goal === 'win') expect(forLearner).toBeGreaterThan(300);
    else expect(Math.abs(forLearner)).toBeLessThan(80);
  }, 30_000);
});

describe('spaced repetition', () => {
  const now = 1_000_000_000_000;
  const day = 86_400_000;
  it('grows the interval on success and resets on failure', () => {
    const first = nextCard(undefined, true, now);
    expect(first.intervalDays).toBe(1);
    const second = nextCard(first, true, now);
    expect(second.intervalDays).toBe(3);
    expect(nextCard(second, true, now).intervalDays).toBe(7);
    const failed = nextCard(second, false, now);
    expect(failed.intervalDays).toBe(0);
    expect(failed.lapses).toBe(1);
    expect(failed.due).toBeLessThan(now + day);
  });
  it('queues due cards before new ones and hides the rest', () => {
    const deck = {
      a: { due: now - day, intervalDays: 1, reps: 1, lapses: 0 },
      b: { due: now + day, intervalDays: 3, reps: 2, lapses: 0 },
      c: { due: now - 2 * day, intervalDays: 1, reps: 1, lapses: 0 },
    };
    expect(queue(['a', 'b', 'c', 'd'], deck, now)).toEqual(['c', 'a', 'd']);
  });
});

describe('training log', () => {
  it('sums the last week and counts the streak', () => {
    const today = new Date(2026, 11, 16);
    const at = (daysAgo: number) => dayKey(new Date(2026, 11, 16 - daysAgo));
    const log = { [at(0)]: { tactics: 10 }, [at(1)]: { tactics: 5, endgames: 5 }, [at(3)]: { play: 15 }, [at(9)]: { play: 99 } };
    expect(lastWeek(log, today)).toMatchObject({ tactics: 15, endgames: 5, play: 15 });
    expect(streak(log, today)).toBe(2);
  });
});
