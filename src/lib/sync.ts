import type { ImportedGame, LinkedAccount } from './import/types';
import type { Placement, PlacementGame } from './placement';
import { supabase } from './supabase';

/**
 * Mirrors a finished placement game and the new estimate to the signed-in
 * user's account. Does nothing in guest mode. Local storage stays the source
 * of truth, so a failed sync never blocks the player.
 */
export async function syncPlacement(placement: Placement, game: PlacementGame) {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    await supabase.from('games').insert({
      user_id: userId,
      source: 'bot',
      pgn: game.pgn,
      user_color: game.color,
      result: game.result,
    });
    await supabase.from('profiles').update({ estimated_rating: placement.estimate }).eq('id', userId);
  } catch {
    // Offline or misconfigured: keep going with the local copy.
  }
}

// ── Imported games ──────────────────────────────────────────────────────────
// Games are backed up to the signed-in user's account and can be restored on
// another device. Analyses are not uploaded: they are quick to recompute and
// large to store.

async function currentUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Uploads games (and the linked account they came from). Safe to call in guest mode. */
export async function backUpGames(games: ImportedGame[], account?: LinkedAccount) {
  try {
    const userId = await currentUserId();
    if (!supabase || !userId) return;
    if (account) {
      await supabase.from('linked_accounts').upsert(
        {
          user_id: userId,
          platform: account.source,
          username: account.username,
          last_synced_at: new Date(account.lastSyncedAt).toISOString(),
        },
        { onConflict: 'user_id,platform' },
      );
    }
    for (let i = 0; i < games.length; i += 200) {
      const rows = games.slice(i, i + 200).map(({ pgn, ...meta }) => ({
        user_id: userId,
        source: meta.source,
        external_id: meta.id,
        pgn,
        user_color: meta.userColor,
        result: meta.result,
        time_class: meta.timeClass,
        opening_eco: meta.eco ?? null,
        played_at: new Date(meta.playedAt).toISOString(),
        meta,
      }));
      await supabase.from('games').upsert(rows, { onConflict: 'user_id,source,external_id' });
    }
  } catch {
    // Offline or misconfigured: the local copy is still complete.
  }
}

/** Games previously backed up from any device. Empty in guest mode. */
export async function fetchBackedUpGames(): Promise<ImportedGame[]> {
  const userId = await currentUserId();
  if (!supabase || !userId) return [];
  const games: ImportedGame[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('games')
      .select('pgn, meta')
      .not('meta', 'is', null)
      .order('played_at', { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error("Couldn't reach your account.");
    for (const row of data ?? []) games.push({ ...(row.meta as Omit<ImportedGame, 'pgn'>), pgn: row.pgn });
    if (!data || data.length < 1000) break;
  }
  return games;
}
