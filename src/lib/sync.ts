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
