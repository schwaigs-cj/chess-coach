import type { LinkedAccount } from '../import/types';
import type { Placement } from '../placement';

// The five rating bands from docs/coaching-strategy.md.
export type Band = 'under600' | '600-1000' | '1000-1400' | '1400-1800' | '1800plus';

export const BAND_LABEL: Record<Band, string> = {
  under600: 'Under 600',
  '600-1000': '600–1000',
  '1000-1400': '1000–1400',
  '1400-1800': '1400–1800',
  '1800plus': '1800 and above',
};

export const BAND_GOAL: Record<Band, string> = {
  under600: 'Stop giving pieces away',
  '600-1000': 'See the basic tactics',
  '1000-1400': 'Build a thinking routine',
  '1400-1800': 'Calculate and convert',
  '1800plus': 'Targeted repair',
};

export function bandOf(rating: number): Band {
  if (rating < 600) return 'under600';
  if (rating < 1000) return '600-1000';
  if (rating < 1400) return '1000-1400';
  if (rating < 1800) return '1400-1800';
  return '1800plus';
}

// Lichess ratings run higher than Chess.com's for the same player. This flat
// offset is a rough community rule of thumb, only used to pick a band.
const LICHESS_OFFSET = 250;
const TIME_CLASS_ORDER = ['rapid', 'blitz', 'classical', 'daily', 'correspondence', 'bullet'];

export type Level = { rating: number; band: Band; source: string };

/**
 * The player's working rating, on roughly the Chess.com scale: a linked
 * account's rating when there is one (rapid first), otherwise the placement
 * estimate. Null until one of those exists.
 */
export function levelOf(accounts: LinkedAccount[], placement: Placement | null): Level | null {
  for (const source of ['chesscom', 'lichess'] as const) {
    const account = accounts.find((a) => a.source === source);
    if (!account) continue;
    for (const timeClass of TIME_CLASS_ORDER) {
      const raw = account.ratings[timeClass];
      if (!raw) continue;
      const rating = source === 'lichess' ? raw - LICHESS_OFFSET : raw;
      const site = source === 'chesscom' ? 'Chess.com' : 'Lichess';
      return { rating, band: bandOf(rating), source: `${site} ${timeClass}` };
    }
  }
  if (placement && placement.games.length >= 3) {
    return { rating: placement.estimate, band: bandOf(placement.estimate), source: 'placement games' };
  }
  return null;
}
