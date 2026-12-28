import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { radius, size, space, theme, type } from '../lib/theme';

/** A one-line text box. `label` is read out, since the placeholder goes once you type. */
export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return <TextInput {...rest} accessibilityLabel={label} placeholderTextColor={theme.textMuted} style={[styles.field, style]} />;
}

const styles = StyleSheet.create({
  field: {
    minHeight: size.button,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: theme.ink,
    color: theme.text,
    // 16 or more, or iPhone browsers zoom in on focus.
    fontSize: type.heading.fontSize,
  },
});
