import { Pressable, StyleSheet } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { Txt } from './Txt';

type Props = { title: string; on?: boolean; onPress: () => void; disabled?: boolean; testID?: string };

export function Chip({ title, on = false, onPress, disabled, testID }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={space.xs}
      style={[styles.chip, on && styles.on, disabled && styles.dimmed]}
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled: !!disabled }}
      testID={testID}
    >
      <Txt variant="small" color={on ? theme.accentText : theme.text} style={styles.text}>
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: size.tap - space.sm, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: theme.surface },
  on: { backgroundColor: theme.accent },
  dimmed: { opacity: 0.5 },
  text: { fontWeight: '700' },
});
