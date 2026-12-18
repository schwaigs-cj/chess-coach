import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Null until the Supabase env vars are set; the app then runs in guest mode. */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          // Web uses the browser's own storage; native needs AsyncStorage.
          storage: Platform.OS === 'web' ? undefined : AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // Web signs in with Google by leaving the page and coming back with a
          // one-time code in the URL; PKCE lets the client swap it for a session.
          flowType: Platform.OS === 'web' ? 'pkce' : 'implicit',
          detectSessionInUrl: Platform.OS === 'web',
        },
      })
    : null;

/**
 * Whether the Supabase project has a sign-in provider switched on, from its
 * public auth settings. Lets the app hide Sign in with Apple until it's set up
 * in the dashboard, without shipping a new build when it is.
 */
export async function authProviderEnabled(provider: 'apple' | 'email'): Promise<boolean> {
  if (!url || !anonKey) return false;
  try {
    const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } });
    if (!response.ok) return false;
    const settings = (await response.json()) as { external?: Record<string, boolean> };
    return settings.external?.[provider] === true;
  } catch {
    return false;
  }
}
