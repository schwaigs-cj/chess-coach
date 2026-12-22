import { StyleSheet, View } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { Mark } from './Logo';
import { Txt } from './Txt';

export type CoachTone = 'neutral' | 'hint' | 'correct' | 'incorrect' | 'lesson';

const TONE: Record<CoachTone, { ink: string; fill: string }> = {
  neutral: { ink: theme.textDim, fill: theme.panel },
  hint: { ink: theme.accent, fill: theme.panel },
  correct: { ink: theme.correct, fill: theme.tint.correct },
  incorrect: { ink: theme.blunder, fill: theme.tint.incorrect },
  lesson: { ink: theme.lesson, fill: theme.tint.lesson },
};

type Props = {
  text: string;
  /** Short heading in the tone's colour, so colour is never the only signal. */
  label?: string;
  tone?: CoachTone;
  /** Smaller text, for short screens. */
  compact?: boolean;
  testID?: string;
};

/** The coach talking: one idea at a time. */
export function CoachBubble({ text, label, tone = 'neutral', compact, testID }: Props) {
  const { ink, fill } = TONE[tone];
  return (
    <View style={styles.row}>
      <View style={[styles.avatar, tone !== 'neutral' && { borderColor: ink }]}>
        <Mark size={size.avatar - space.lg} />
      </View>
      <View style={[styles.bubble, { backgroundColor: fill }, compact && styles.compact]} accessibilityLiveRegion="polite">
        {label && (
          <Txt variant="label" color={ink} testID={testID && `${testID}-label`}>
            {label}
          </Txt>
        )}
        <Txt variant={compact ? 'heading' : 'coach'} testID={testID}>
          {text}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, width: '100%' },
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
  bubble: { flex: 1, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  compact: { padding: space.md },
});
