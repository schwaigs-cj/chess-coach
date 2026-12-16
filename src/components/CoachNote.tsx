import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { coachError } from '../lib/coach/deepAnalysis';
import { supabase } from '../lib/supabase';
import { theme } from '../lib/theme';

type Props = { kind: 'move'; payload: unknown };

/**
 * A short note from the AI coach on one mistake, fetched on request. Appears
 * only for signed-in users; the built-in explanation above it works for
 * everyone. The deep analysis of the whole profile is DeepAnalysis.tsx.
 */
export function CoachNote({ kind, payload }: Props) {
  const { session } = useAuth();
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; text?: string }>({
    status: 'idle',
  });
  if (!supabase || !session) return null;

  async function ask() {
    setState({ status: 'loading' });
    const { data, error } = await supabase!.functions.invoke('coach', { body: { kind, payload } });
    if (error || !data?.text) {
      setState({ status: 'error', text: await coachError(error) });
      return;
    }
    setState({ status: 'done', text: data.text });
  }

  if (state.status === 'done' || state.status === 'error') {
    return (
      <View style={styles.note}>
        <Text style={styles.label}>AI coach</Text>
        <Text style={styles.text}>{state.text}</Text>
      </View>
    );
  }
  return (
    <Pressable onPress={ask} disabled={state.status === 'loading'} accessibilityRole="button">
      <Text style={styles.link}>{state.status === 'loading' ? 'Asking the AI coach…' : 'Ask the AI coach'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  note: { borderLeftWidth: 3, borderLeftColor: theme.accent, paddingLeft: 12, gap: 4 },
  label: { color: theme.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  text: { color: theme.text, fontSize: 15, lineHeight: 22 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700' },
});
