import { supabase } from '../supabase';

export * from './refresh';
import type { DeepAnalysis } from './refresh';

/** The saved analysis for the signed-in user, if there is one. */
export async function loadDeepAnalysis(): Promise<DeepAnalysis | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('coach_analysis').select('note, games, created_at').maybeSingle();
  return data ? { text: data.note, games: data.games, createdAt: data.created_at } : null;
}

/** The function's own message, when it sent one, is the useful part of an error. */
export async function coachError(error: unknown) {
  try {
    const detail = await (error as { context?: Response })?.context?.json();
    if (typeof detail?.error === 'string') return detail.error as string;
  } catch {}
  return 'The AI coach is unavailable right now.';
}

/** Asks the coach function for the analysis; it returns the saved one unless a refresh is due. */
export async function requestDeepAnalysis(payload: unknown): Promise<DeepAnalysis> {
  const { data, error } = await supabase!.functions.invoke('coach', { body: { kind: 'profile', payload } });
  if (error || !data?.text) throw new Error(await coachError(error));
  return { text: data.text, games: data.games, createdAt: data.createdAt };
}
