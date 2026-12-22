import { StyleSheet, View } from 'react-native';
import { radius, space, theme } from '../lib/theme';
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
  );
}

const styles = StyleSheet.create({
  bubble: { width: '100%', borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  compact: { padding: space.md },
});
