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
