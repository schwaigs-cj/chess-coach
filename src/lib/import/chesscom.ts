import { AccountNotFound, type ImportedGame, type Progress, type Ratings } from './types';

// Chess.com's public data API: read-only, no key, any username.
// https://www.chess.com/news/view/published-data-api
// Requests go one at a time, which is what Chess.com asks of clients.

const API = 'https://api.chess.com/pub/player';
/** First import reaches this far back; later syncs only fetch what's new. */
const FIRST_IMPORT_MONTHS = 12;

type ApiPlayer = { username: string; rating: number; result: string };
type ApiGame = {
  url: string;
  pgn?: string;
  end_time: number;
  time_class: string;
  rules: string;
  white: ApiPlayer;
  black: ApiPlayer;
};

async function getJson<T>(url: string, username: string): Promise<T> {
  const response = await fetch(url);
  if (response.status === 404) throw new AccountNotFound('chesscom', username);
  if (!response.ok) throw new Error(`Chess.com is not responding (error ${response.status}). Try again shortly.`);
  return response.json() as Promise<T>;
}

const header = (pgn: string, name: string) => pgn.match(new RegExp(`\\[${name} "([^"]*)"\\]`))?.[1];

function toGame(game: ApiGame, username: string): ImportedGame | null {
  if (game.rules !== 'chess' || !game.pgn) return null;
  const isWhite = game.white.username.toLowerCase() === username;
  const me = isWhite ? game.white : game.black;
  const them = isWhite ? game.black : game.white;
  // ECOUrl ends in the opening's name, e.g. ".../openings/Sicilian-Defense-Open".
  const opening = header(game.pgn, 'ECOUrl')?.split('/').pop()?.replace(/-/g, ' ');
  return {
    id: `chesscom-${game.url.split('/').pop()}`,
    source: 'chesscom',
    url: game.url,
    pgn: game.pgn,
    playedAt: game.end_time * 1000,
    userColor: isWhite ? 'w' : 'b',
    result: me.result === 'win' ? 'win' : them.result === 'win' ? 'loss' : 'draw',
    timeClass: game.time_class,
    opponent: them.username,
    userRating: me.rating,
    opponentRating: them.rating,
    opening,
    eco: header(game.pgn, 'ECO'),
  };
}

export async function fetchChessComRatings(rawUsername: string): Promise<Ratings> {
  const username = rawUsername.trim().toLowerCase();
  const stats = await getJson<Record<string, { last?: { rating: number } }>>(
    `${API}/${encodeURIComponent(username)}/stats`,
    rawUsername,
  );
  const ratings: Ratings = {};
  for (const timeClass of ['rapid', 'blitz', 'bullet', 'daily']) {
    const rating = stats[`chess_${timeClass}`]?.last?.rating;
    if (rating) ratings[timeClass] = rating;
  }
  return ratings;
}

export async function fetchChessComGames(
  rawUsername: string,
  sinceMs: number | undefined,
  onProgress: Progress,
): Promise<ImportedGame[]> {
  const username = rawUsername.trim().toLowerCase();
  const { archives } = await getJson<{ archives: string[] }>(
    `${API}/${encodeURIComponent(username)}/games/archives`,
    rawUsername,
  );

  // Archive URLs end in /YYYY/MM, oldest first.
  let months = archives;
  if (sinceMs) {
    const since = new Date(sinceMs);
    const cutoff = `${since.getUTCFullYear()}/${String(since.getUTCMonth() + 1).padStart(2, '0')}`;
    months = archives.filter((url) => url.slice(-7) >= cutoff);
  } else {
    months = archives.slice(-FIRST_IMPORT_MONTHS);
  }

  const games: ImportedGame[] = [];
  for (const url of [...months].reverse()) {
    onProgress(`Chess.com: fetching ${url.slice(-7).replace('/', '-')} (${games.length} games so far)`);
    const month = await getJson<{ games: ApiGame[] }>(url, rawUsername);
    for (const raw of month.games) {
      const game = toGame(raw, username);
      if (game && (!sinceMs || game.playedAt > sinceMs)) games.push(game);
    }
  }
  return games;
}
