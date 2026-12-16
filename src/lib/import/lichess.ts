import { AccountNotFound, type ImportedGame, type Progress, type Ratings } from './types';

// Lichess's open API: public games and ratings by username, no key needed.
// https://lichess.org/api

const API = 'https://lichess.org/api';
/** First import takes this many most-recent games; later syncs fetch what's new. */
const FIRST_IMPORT_GAMES = 300;

type ApiSide = { user?: { name: string }; rating?: number; aiLevel?: number };
type ApiGame = {
  id: string;
  variant: string;
  speed: string;
  createdAt: number;
  lastMoveAt?: number;
  players: { white: ApiSide; black: ApiSide };
  winner?: 'white' | 'black';
  opening?: { eco: string; name: string };
  pgn?: string;
};

async function get(url: string, username: string, accept: string) {
  const response = await fetch(url, { headers: { Accept: accept } });
  if (response.status === 404) throw new AccountNotFound('lichess', username);
  if (response.status === 429) throw new Error('Lichess is rate-limiting requests. Wait a minute and try again.');
  if (!response.ok) throw new Error(`Lichess is not responding (error ${response.status}). Try again shortly.`);
  return response;
}

const nameOf = (side: ApiSide) =>
  side.user?.name ?? (side.aiLevel ? `Stockfish level ${side.aiLevel}` : 'Anonymous');

function toGame(game: ApiGame, username: string): ImportedGame | null {
  if (game.variant !== 'standard' || !game.pgn) return null;
  const isWhite = game.players.white.user?.name.toLowerCase() === username;
  const me = isWhite ? game.players.white : game.players.black;
  const them = isWhite ? game.players.black : game.players.white;
  const myColour = isWhite ? 'white' : 'black';
  return {
    id: `lichess-${game.id}`,
    source: 'lichess',
    url: `https://lichess.org/${game.id}`,
    pgn: game.pgn,
    playedAt: game.lastMoveAt ?? game.createdAt,
    userColor: isWhite ? 'w' : 'b',
    result: !game.winner ? 'draw' : game.winner === myColour ? 'win' : 'loss',
    timeClass: game.speed,
    opponent: nameOf(them),
    userRating: me.rating,
    opponentRating: them.rating,
    opening: game.opening?.name,
    eco: game.opening?.eco,
  };
}

export async function fetchLichessRatings(rawUsername: string): Promise<Ratings> {
  const username = rawUsername.trim();
  const response = await get(`${API}/user/${encodeURIComponent(username)}`, username, 'application/json');
  const user = (await response.json()) as {
    disabled?: boolean;
    perfs?: Record<string, { rating: number; games: number; prov?: boolean }>;
  };
  if (user.disabled) throw new AccountNotFound('lichess', username);
  const ratings: Ratings = {};
  for (const timeClass of ['rapid', 'blitz', 'bullet', 'classical', 'correspondence']) {
    const perf = user.perfs?.[timeClass];
    if (perf && perf.games > 0) ratings[timeClass] = perf.rating;
  }
  return ratings;
}

export async function fetchLichessGames(
  rawUsername: string,
  sinceMs: number | undefined,
  onProgress: Progress,
): Promise<ImportedGame[]> {
  const username = rawUsername.trim();
  const params = new URLSearchParams({ pgnInJson: 'true', opening: 'true', clocks: 'true' });
  if (sinceMs) params.set('since', String(sinceMs + 1));
  else params.set('max', String(FIRST_IMPORT_GAMES));

  onProgress('Lichess: fetching games (this can take a minute)');
  const response = await get(
    `${API}/games/user/${encodeURIComponent(username)}?${params}`,
    username,
    'application/x-ndjson',
  );
  // One JSON object per line.
  const text = await response.text();
  const games: ImportedGame[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const game = toGame(JSON.parse(line) as ApiGame, username.toLowerCase());
    if (game) games.push(game);
  }
  return games;
}
