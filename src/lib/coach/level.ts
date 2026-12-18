import type { ImportedGame, LinkedAccount } from '../import/types';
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

const SITE = { chesscom: 'Chess.com', lichess: 'Lichess' } as const;

/** The time class the player uses most on a site, among those with a rating. */
function mainTimeClass(ratings: Record<string, number>, games: ImportedGame[]) {
  const played = new Map<string, number>();
  for (const g of games) played.set(g.timeClass, (played.get(g.timeClass) ?? 0) + 1);
  const rated = Object.keys(ratings).filter((t) => ratings[t] > 0);
  if (rated.length === 0) return null;
  return rated.sort(
    (a, b) =>
      (played.get(b) ?? 0) - (played.get(a) ?? 0) ||
      TIME_CLASS_ORDER.indexOf(a) - TIME_CLASS_ORDER.indexOf(b),
  )[0];
}

/**
 * The player's working rating, on roughly the Chess.com scale. A linked
 * account comes first: the rating in the time class they play most (rapid
 * breaks ties), or failing that, their rating in their latest imported game.
 * Without an account, the placement estimate. Null until one of those exists,
 * so anyone with games on Chess.com or Lichess never needs the placement games.
 */
export function levelOf(
  accounts: LinkedAccount[],
  placement: Placement | null,
  games: ImportedGame[] = [],
): Level | null {
  for (const source of ['chesscom', 'lichess'] as const) {
    const account = accounts.find((a) => a.source === source);
    if (!account) continue;
    const mine = games.filter((g) => g.source === source);
    const adjust = (raw: number) => (source === 'lichess' ? raw - LICHESS_OFFSET : raw);

    const timeClass = mainTimeClass(account.ratings, mine);
    if (timeClass) {
      const rating = adjust(account.ratings[timeClass]);
      return { rating, band: bandOf(rating), source: `${SITE[source]} ${timeClass}` };
    }
    const latest = mine
      .filter((g) => g.userRating)
      .sort((a, b) => b.playedAt - a.playedAt)[0];
    if (latest?.userRating) {
      const rating = adjust(latest.userRating);
      return { rating, band: bandOf(rating), source: `${SITE[source]} games` };
    }
  }
  if (placement && placement.games.length >= 3) {
    return { rating: placement.estimate, band: bandOf(placement.estimate), source: 'placement games' };
  }
  return null;
}

/** True when the level comes from a linked account, so placement games are optional. */
export const fromAccount = (level: Level | null) => level !== null && level.source !== 'placement games';
