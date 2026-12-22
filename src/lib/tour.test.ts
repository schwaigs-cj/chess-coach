import { Chess } from 'chess.js';
import { describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => void store.set(k, v) },
}));

import { FIRST_WIN, TOUR } from '../components/tourSteps';
import { markTourSeen, tourSeen } from './tour';

describe('first-login tour', () => {
  it('shows once', async () => {
    expect(await tourSeen()).toBe(false);
    await markTourSeen();
    expect(await tourSeen()).toBe(true);
  });

  it('opens on a real checkmate, and the only one there is', () => {
    const mates = new Chess(FIRST_WIN.fen).moves({ verbose: true }).filter((m) => m.san.endsWith('#'));
    expect(mates.map((m) => [m.from, m.to])).toEqual([[FIRST_WIN.from, FIRST_WIN.to]]);
  });

  it('shows every feature with a board that moves', () => {
    expect(TOUR.map((s) => s.key)).toEqual(['win', 'review', 'practice', 'openings', 'endgames', 'play', 'plan']);
    for (const step of TOUR.slice(1, -1)) expect(step.frames!.length).toBeGreaterThan(1);
  });
});
