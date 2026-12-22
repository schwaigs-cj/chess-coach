import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../lib/auth';
import { coachError } from '../lib/coach/deepAnalysis';
import { supabase } from '../lib/supabase';
import { size, space, theme } from '../lib/theme';
import { Chip } from './Chip';
import { Txt } from './Txt';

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
        <Txt variant="label" color={theme.accent}>AI coach</Txt>
        <Txt>{state.text}</Txt>
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <Chip
        title={state.status === 'loading' ? 'Asking the AI coach…' : 'Ask the AI coach'}
        onPress={ask}
        disabled={state.status === 'loading'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  note: { borderLeftWidth: size.edge, borderLeftColor: theme.accent, paddingLeft: space.md, gap: space.xs },
  row: { flexDirection: 'row' },
});
