import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import {
  gamesUntilFirst,
  loadDeepAnalysis,
  refreshStatus,
  requestDeepAnalysis,
  type DeepAnalysis as Saved,
} from '../lib/coach/deepAnalysis';
import { supabase } from '../lib/supabase';
import { theme } from '../lib/theme';

type Props = { games: number; payload: unknown };
type Refresh = ReturnType<typeof refreshStatus>;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The AI coach's deep analysis of the player's tendencies. Saved to their
 * account, so it is shown without a new request until a refresh is due.
 * Appears only for signed-in users.
 */
export function DeepAnalysis({ games, payload }: Props) {
  const { session } = useAuth();
  const signedIn = Boolean(supabase && session);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [refresh, setRefresh] = useState<Refresh | null>(null);
  const [status, setStatus] = useState<'loading' | 'idle' | 'asking'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    loadDeepAnalysis()
      .catch(() => null)
      .then((found) => {
        if (!live) return;
        setSaved(found);
        setRefresh(found ? refreshStatus(found, games, Date.now()) : null);
        setStatus('idle');
      });
    return () => {
      live = false;
    };
  }, [signedIn, games]);

  if (!signedIn || status === 'loading') return null;

  async function ask() {
    setStatus('asking');
    setError(null);
    try {
      const fresh = await requestDeepAnalysis(payload);
      setSaved(fresh);
      setRefresh(refreshStatus(fresh, games, Date.now()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI coach is unavailable right now.');
    }
    setStatus('idle');
  }

  const waiting = gamesUntilFirst(games);
  const link = (label: string) => (
    <Pressable onPress={ask} disabled={status === 'asking'} accessibilityRole="button">
      <Text style={styles.link}>{status === 'asking' ? 'The AI coach is studying your games…' : label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.note} testID="deep-analysis">
      <Text style={styles.label}>AI coach · deep analysis</Text>
      {saved ? (
        <>
          <Text style={styles.text}>{saved.text}</Text>
          <Text style={styles.dim}>
            Based on {plural(saved.games, 'game')}, {new Date(saved.createdAt).toLocaleDateString()}.{' '}
            {refresh?.ready
              ? ''
              : refresh && refresh.gamesLeft > 0
                ? `Refreshes after ${plural(refresh.gamesLeft, 'more analysed game')}.`
                : refresh
                  ? `Can be refreshed in ${plural(refresh.daysLeft, 'day')}.`
                  : ''}
          </Text>
          {refresh?.ready && link('Refresh with your new games')}
        </>
      ) : waiting > 0 ? (
        <Text style={styles.dim}>Available once {plural(waiting, 'more game')} has been analysed.</Text>
      ) : (
        link('Get your deep analysis')
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { borderLeftWidth: 3, borderLeftColor: theme.accent, paddingLeft: 12, gap: 6 },
  label: { color: theme.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  text: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 13, lineHeight: 19 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700' },
  error: { color: theme.danger, fontSize: 14 },
});
