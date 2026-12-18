import { describe, expect, it } from 'vitest';
import { linesFor, nextOpening, OPENINGS, openingOrder } from './library';

describe('opening order', () => {
  it('lists every line exactly once', () => {
    const { all } = openingOrder([], 1000);
    expect(all).toHaveLength(OPENINGS.length);
    expect(new Set(all.map((l) => l.id)).size).toBe(OPENINGS.length);
  });

  it('puts lines from your own openings first', () => {
    const own = OPENINGS[OPENINGS.length - 1];
    const { all, personal } = openingOrder([{ name: own.family, color: own.side, games: 5, score: 40 }], 1000);
    expect(personal.length).toBeGreaterThan(0);
    expect(all[0].id).toBe(linesFor(own.family, own.side)[0].id);
  });

  it('Next walks the list in order and stops at the end', () => {
    const { all } = openingOrder([], 1000);
    expect(nextOpening(all, all[0].id)?.id).toBe(all[1].id);
    expect(nextOpening(all, all[all.length - 1].id)).toBeUndefined();
    expect(nextOpening(all, 'missing')).toBeUndefined();
  });
});
