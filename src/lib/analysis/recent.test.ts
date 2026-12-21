import { describe, expect, it } from 'vitest';
import { pickRecent } from './recent';

const games = [
  { id: 'old', playedAt: 1 },
  { id: 'newest', playedAt: 5 },
  { id: 'mid', playedAt: 3 },
  { id: 'newer', playedAt: 4 },
];

describe('pickRecent', () => {
  it('takes the newest games first, up to the limit', () => {
    expect(pickRecent(games, new Set(), 2)).toEqual(['newest', 'newer']);
  });

  it('skips games already analysed, so the next batch reaches further back', () => {
    expect(pickRecent(games, new Set(['newest', 'newer']), 2)).toEqual(['mid', 'old']);
  });

  it('takes everything without a limit', () => {
    expect(pickRecent(games, new Set(['mid']))).toEqual(['newest', 'newer', 'old']);
  });
});
