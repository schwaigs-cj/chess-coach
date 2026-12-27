import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Scene } from '../lib/scenes/scenes';
import { radius, size, space, theme } from '../lib/theme';
import { MiniBoard } from './MiniBoard';
import { Txt } from './Txt';

type Props = {
  scene: Scene;
  tone?: { light: string; dark: string };
  title: string;
  detail?: string;
  /** A third line, for where the player stands with it. */
  state?: { text: string; color: string };
  /** Goes on the right. */
  aside?: ReactNode;
  onPress: () => void;
  testID?: string;
};

/** Something to open, shown by its position. The list row for games, lessons, openings and drills. */
export function PositionRow({ scene, tone, title, detail, state, aside, onPress, testID }: Props) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <MiniBoard scene={scene} width={size.thumb} tone={tone} />
      <View style={styles.words}>
        <Txt variant="heading" numberOfLines={2}>
          {title}
        </Txt>
        {detail && (
          <Txt variant="small" color={theme.textDim} numberOfLines={2}>
            {detail}
          </Txt>
        )}
        {state && (
          <Txt variant="small" color={state.color} style={styles.state}>
            {state.text}
          </Txt>
        )}
      </View>
      {aside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The fill reaches past the column when pressed, so the picture still lines up with the text above.
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.sm, marginHorizontal: -space.sm, borderRadius: radius.md },
  pressed: { backgroundColor: theme.panel },
  words: { flex: 1 },
  state: { fontWeight: '700' },
});
