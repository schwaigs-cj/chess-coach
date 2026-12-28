import { Pressable, StyleSheet, View } from 'react-native';
import { setBoardColor, useBoardColor } from '../lib/boardColor';
import type { Scene } from '../lib/scenes/scenes';
import type { BoardColor } from '../lib/settings';
import { radius, size, space, theme } from '../lib/theme';
import { MiniBoard } from './MiniBoard';
import { Txt } from './Txt';

const CHOICES: { color: BoardColor; name: string }[] = [
  { color: 'brown', name: 'Brown' },
  { color: 'purple', name: 'Purple' },
  { color: 'stone', name: 'Stone gray' },
  { color: 'blue', name: 'Soft blue' },
  { color: 'green', name: 'Soft green' },
  { color: 'rose', name: 'Rose' },
];

/** Both colours of piece on both colours of square, to judge the board by. */
const SAMPLE: Scene = { fen: '8/8/8/8/3qN3/3Pk3/8/7K w - - 0 1', orientation: 'w', focus: ['d4', 'e3'] };

/** The board colours to pick from, each shown as a piece of that board. */
export function BoardPicker() {
  const picked = useBoardColor();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Board color">
      {CHOICES.map(({ color, name }) => {
        const on = color === picked;
        return (
          <Pressable
            key={color}
            onPress={() => setBoardColor(color)}
            accessibilityRole="radio"
            accessibilityLabel={name}
            aria-checked={on}
            testID={`board-${color}`}
            style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
          >
            <View style={[styles.frame, on && styles.on]}>
              <MiniBoard scene={SAMPLE} width={size.swatch} cols={2} rows={2} color={color} />
            </View>
            <Txt variant="label" color={on ? theme.accent : theme.text}>
              {name}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  choice: { alignItems: 'center', gap: space.xs },
  frame: { padding: space.xs, borderRadius: radius.md, borderWidth: 3, borderColor: 'transparent' },
  on: { borderColor: theme.accent },
  pressed: { opacity: 0.7 },
});
