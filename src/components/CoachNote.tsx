import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { theme } from '../lib/theme';

type Props = { kind: 'profile' | 'move'; payload: unknown };

/**
 * A note from the AI coach, fetched on request. Appears only for signed-in
 * users; the built-in coach text above it works for everyone.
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
      // The function's own message, when it sent one, is the useful part.
      let message = 'The AI coach is unavailable right now.';
      try {
        const detail = await (error as { context?: Response })?.context?.json();
        if (typeof detail?.error === 'string') message = detail.error;
      } catch {}
      setState({ status: 'error', text: message });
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
