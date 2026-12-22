import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { IconButton } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { Mark } from './Logo';
import { Txt } from './Txt';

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
    <Card style={[styles.card, { borderLeftColor: color }]} testID="coach">
      <View style={styles.head}>
        <View style={[styles.avatar, voice.speaking && styles.speaking]}>
          <Mark size={size.avatar - space.lg} />
        </View>
        <Txt variant="heading" color={color} numberOfLines={2} style={styles.title}>
          {title}
        </Txt>
        {voice.available && voice.enabled && (
          <>
            <IconButton icon="replay" label="Replay the coach" onPress={voice.replay} testID="coach-replay" />
            <IconButton icon="sound" label="Mute the coach" role="switch" on onPress={() => voice.setEnabled(false)} testID="coach-voice" />
          </>
        )}
      </View>
      <Txt testID="coach-text" accessibilityLiveRegion="polite">
        {text}
      </Txt>
      {voice.available && !voice.enabled && (
        <View style={styles.listen}>
          <Chip title="Read it aloud" onPress={() => voice.setEnabled(true)} testID="coach-listen" />
        </View>
      )}
      {voice.checked && !voice.available && (
        <Txt variant="small" color={theme.textDim} testID="coach-no-voice">
          Voice coaching needs a browser with built-in speech, such as Safari, Chrome or Edge.
        </Txt>
      )}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderLeftWidth: size.edge },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  avatar: {
    width: size.avatar,
    height: size.avatar,
    borderRadius: radius.pill,
    backgroundColor: theme.ink,
    borderWidth: 2,
    borderColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speaking: { borderColor: theme.accent },
  title: { flex: 1 },
  listen: { flexDirection: 'row' },
});
