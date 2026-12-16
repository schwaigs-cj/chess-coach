import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Color } from 'chess.js';

export type GameResult = 'win' | 'loss' | 'draw';

export type PlacementGame = { botElo: number; color: Color; result: GameResult; pgn: string };

export type Placement = {
  /** Starting guess, from the level the player picked. */
  seed: number;
  estimate: number;
  games: PlacementGame[];
};

export const MIN_GAMES = 3;
export const MAX_GAMES = 5;
const MIN_RATING = 400;
const MAX_RATING = 2800;

export const LEVELS = [
  { label: 'New to chess', detail: 'I know how the pieces move', seed: 600 },
  { label: 'Beginner', detail: 'I play now and then', seed: 900 },
  { label: 'Intermediate', detail: 'I know some openings and tactics', seed: 1300 },
  { label: 'Advanced', detail: 'I play regularly and study', seed: 1800 },
];

// Big early steps that shrink with each game: the first games locate the
// player roughly, the later ones refine.
const STEP = [400, 300, 220, 180, 150];
// Honest uncertainty for an estimate built from this few games.
const MARGIN = [350, 250, 200, 170, 150];

const clamp = (n: number) => Math.max(MIN_RATING, Math.min(MAX_RATING, n));

export function startPlacement(seed: number): Placement {
  return { seed, estimate: seed, games: [] };
}

/** The bot plays at the current estimate, rounded to a tidy number. */
export function nextBotElo(p: Placement) {
  return clamp(Math.round(p.estimate / 50) * 50);
}

export function nextColor(p: Placement): Color {
  return p.games.length % 2 === 0 ? 'w' : 'b';
}

export function recordGame(p: Placement, game: PlacementGame): Placement {
  const score = game.result === 'win' ? 1 : game.result === 'draw' ? 0.5 : 0;
  const expected = 1 / (1 + 10 ** ((game.botElo - p.estimate) / 400));
  const step = STEP[Math.min(p.games.length, STEP.length - 1)];
  return {
    ...p,
    estimate: clamp(Math.round(p.estimate + step * (score - expected))),
    games: [...p.games, game],
  };
}

export function margin(p: Placement) {
  return MARGIN[Math.min(Math.max(p.games.length - 1, 0), MARGIN.length - 1)];
}

export const isRated = (p: Placement) => p.games.length >= MIN_GAMES;
export const canPlayMore = (p: Placement) => p.games.length < MAX_GAMES;

const KEY = 'placement.v1';

export async function loadPlacement(): Promise<Placement | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Placement) : null;
  } catch {
    return null;
  }
}

export async function savePlacement(p: Placement | null) {
  try {
    if (p) await AsyncStorage.setItem(KEY, JSON.stringify(p));
    else await AsyncStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable (private browsing); the session still works.
  }
}
