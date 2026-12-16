/**
 * The AI coach's deep analysis is written once by the strongest model, saved
 * to the player's account, and refreshed only when there is enough new play
 * to change the picture. The coach function enforces the same rules; keep
 * these numbers in step with supabase/functions/coach/index.ts.
 * Kept free of app imports so the rules can be unit tested.
 */
export const MIN_GAMES = 10;
export const REFRESH_GAMES = 25;
export const REFRESH_DAYS = 7;

export type DeepAnalysis = { text: string; games: number; createdAt: string };

/** Games still needed before a first analysis; 0 when ready. */
export const gamesUntilFirst = (games: number) => Math.max(0, MIN_GAMES - games);

export function refreshStatus(saved: DeepAnalysis, games: number, now: number) {
  const gamesLeft = Math.max(0, saved.games + REFRESH_GAMES - games);
  const dueAt = new Date(saved.createdAt).getTime() + REFRESH_DAYS * 86_400_000;
  const daysLeft = Math.max(0, Math.ceil((dueAt - now) / 86_400_000));
  return { ready: gamesLeft === 0 && daysLeft === 0, gamesLeft, daysLeft };
}

