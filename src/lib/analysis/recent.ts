/** How many games the default "analyse" button takes on at once. */
export const RECENT_BATCH = 50;

/**
 * The newest games that still need analysing, newest first, at most `limit` of them.
 * Pressing again picks up the next batch back in time.
 */
export function pickRecent(
  games: readonly { id: string; playedAt: number }[],
  analysed: ReadonlySet<string>,
  limit = Infinity,
): string[] {
  return games
    .filter((g) => !analysed.has(g.id))
    .sort((a, b) => b.playedAt - a.playedAt)
    .slice(0, limit)
    .map((g) => g.id);
}
