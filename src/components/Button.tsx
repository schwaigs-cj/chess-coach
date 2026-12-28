import { Pressable, StyleSheet } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Props = {
  title: string;
  onPress: () => void;
  /** One primary per screen. `quiet` is text only, for the least important way out. */
  variant?: 'primary' | 'secondary' | 'quiet';
  /** For a button on an amber background, where the colours swap. */
  onAccent?: boolean;
  disabled?: boolean;
  testID?: string;
};

const INK = { primary: theme.accentText, secondary: theme.text, quiet: theme.textDim } as const;
const INK_ON_ACCENT = { primary: theme.text, secondary: theme.accentText, quiet: theme.accentText } as const;

export function Button({ title, onPress, variant = 'primary', onAccent, disabled, testID }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.base, styles[variant], onAccent && ON_ACCENT[variant], (pressed || disabled) && styles.dimmed]}
    >
      <Txt variant="heading" center color={(onAccent ? INK_ON_ACCENT : INK)[variant]}>
        {title}
      </Txt>
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Drawn on a fill, for controls in a row. */
  filled?: boolean;
  on?: boolean;
  role?: 'button' | 'switch';
  testID?: string;
};

export function IconButton({ icon, label, onPress, disabled, filled, on, role = 'button', testID }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'switch' ? { checked: !!on } : { disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [styles.icon, filled && styles.filled, (pressed || disabled) && styles.dimmed]}
    >
      <Icon name={icon} color={on ? theme.accent : filled ? theme.text : theme.textDim} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: size.button, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: theme.accent },
  secondary: { backgroundColor: theme.surface },
  quiet: { backgroundColor: 'transparent' },
  darkFill: { backgroundColor: theme.bg },
  outline: { backgroundColor: 'transparent', borderWidth: 2, borderColor: theme.accentText },
  dimmed: { opacity: 0.5 },
  icon: { minWidth: size.tap, height: size.tap, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  filled: { flex: 1, backgroundColor: theme.surface },
});

const ON_ACCENT = { primary: styles.darkFill, secondary: styles.outline, quiet: undefined } as const;
