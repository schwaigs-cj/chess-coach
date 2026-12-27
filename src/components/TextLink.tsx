import { Pressable, StyleSheet } from 'react-native';
import { space, theme } from '../lib/theme';
import { Txt } from './Txt';

/** A small action in text, for things beside the main one. */
export function TextLink({ title, onPress, disabled, testID }: { title: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={space.md} accessibilityRole="button" testID={testID} style={({ pressed }) => pressed && styles.pressed}>
      <Txt variant="label" color={disabled ? theme.textDim : theme.accent}>
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({ pressed: { opacity: 0.6 } });
