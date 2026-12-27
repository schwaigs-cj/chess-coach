import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Scene } from '../lib/scenes/scenes';
import { space, theme } from '../lib/theme';
import { MiniBoard } from './MiniBoard';
import { Txt } from './Txt';

type Props = { scene: Scene; tone: { light: string; dark: string }; /** Takes a whole row and shows two ranks of the board. Otherwise two go to a row. */ wide?: boolean; title: string; detail: string; onPress: () => void; testID?: string };

/** A way to practise on Home, shown by a position from it. */
export function SceneTile({ scene, tone, wide, title, detail, onPress, testID }: Props) {
  const [cols, rows] = wide ? [8, 2] : [4, 3];
  const [width, setWidth] = useState(0);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} style={({ pressed }) => [styles.tile, !wide && styles.half, pressed && styles.pressed]}>
      {/* Holds the space until the width is known, so the page doesn't jump. */}
      <View style={{ aspectRatio: cols / rows }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <MiniBoard scene={scene} width={width} cols={cols} rows={rows} tone={tone} />}
      </View>
      <View>
        <Txt variant="heading">{title}</Txt>
        <Txt variant="small" color={theme.textDim} numberOfLines={1}>
          {detail}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { gap: space.sm },
  half: { flexGrow: 1, flexBasis: '45%' },
  pressed: { opacity: 0.7 },
});
