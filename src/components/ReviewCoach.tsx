import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '../lib/theme';

type Props = {
  /** Small heading: the move and its label, or "Coach". */
  title: string;
  color: string;
  /** What the coach says. Always shown, whether or not the voice is on. */
  text: string;
  voice: {
    available: boolean;
    checked: boolean;
    enabled: boolean;
    speaking: boolean;
    setEnabled: (on: boolean) => void;
    replay: () => void;
  };
  children?: ReactNode;
};

/**
 * The review coach's speech bubble: the note for the current move, with the
 * voice switch and a replay button. The text is the fallback and the record;
 * the voice only reads it out.
 */
export function ReviewCoach({ title, color, text, voice, children }: Props) {
  return (
    <View style={[styles.card, { borderLeftColor: color }]} testID="coach">
      <View style={styles.head}>
        <View style={[styles.avatar, voice.speaking && styles.avatarSpeaking]}>
          <Text style={styles.avatarText}>{voice.speaking ? '♪' : '♞'}</Text>
        </View>
        <Text style={[styles.title, { color }]} numberOfLines={2}>
          {title}
        </Text>
        {voice.available && voice.enabled && (
          <View style={styles.controls}>
            <Pressable
              onPress={voice.replay}
              style={styles.control}
              accessibilityRole="button"
              accessibilityLabel="Replay the coach"
              testID="coach-replay"
            >
              <Text style={styles.controlText}>↻</Text>
            </Pressable>
            <Pressable
              onPress={() => voice.setEnabled(!voice.enabled)}
              style={[styles.control, voice.enabled && styles.controlOn]}
              accessibilityRole="switch"
              accessibilityState={{ checked: voice.enabled }}
              accessibilityLabel={voice.enabled ? 'Mute the coach' : 'Turn on the coach voice'}
              testID="coach-voice"
            >
              <Text style={[styles.controlText, voice.enabled && styles.controlTextOn]}>
                {voice.enabled ? '🔊' : '🔇'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
      <Text style={styles.text} testID="coach-text" accessibilityLiveRegion="polite">
        {text}
      </Text>
      {voice.available && !voice.enabled && (
        <Pressable
          onPress={() => voice.setEnabled(true)}
          style={({ pressed }) => [styles.listen, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Turn on the voice coach"
          testID="coach-listen"
        >
          <Text style={styles.listenText}>🔊 Hear the coach talk you through it</Text>
        </Pressable>
      )}
      {voice.checked && !voice.available && (
        <Text style={styles.noVoice} testID="coach-no-voice">
          Voice coaching needs a browser with built-in speech, such as Safari, Chrome or Edge.
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.panel, borderRadius: 8, borderLeftWidth: 4, padding: 12, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSpeaking: { backgroundColor: theme.accent },
  avatarText: { color: theme.text, fontSize: 18 },
  title: { flex: 1, fontSize: 15, fontWeight: '800' },
  controls: { flexDirection: 'row', gap: 6 },
  control: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlOn: { backgroundColor: theme.accent },
  controlText: { color: theme.text, fontSize: 17 },
  controlTextOn: { color: theme.accentText },
  text: { color: theme.text, fontSize: 15, lineHeight: 22 },
  listen: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: theme.accent,
  },
  listenText: { color: theme.accentText, fontSize: 15, fontWeight: '800' },
  noVoice: { color: theme.textDim, fontSize: 13, lineHeight: 18 },
});
