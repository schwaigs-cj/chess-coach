import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { radius, size, space, theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

type Props = { icon: IconName; title: string; detail: string; color: string; onPress: () => void; testID?: string };

/** One feature on Home, in its own colour. Two to a row. */
export function FeatureTile({ icon, title, detail, color, onPress, testID }: Props) {
  const id = useId().replace(/[^\w-]/g, '');
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={testID} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      {/* Its own box: inside a padded one, iOS measures 100% without the padding. */}
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.42} />
              <Stop offset="1" stopColor={color} stopOpacity={0.05} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      <View style={styles.art}>
        <Icon name={icon} color={color} size={size.tileArt} />
      </View>
      <Icon name={icon} color={color} size={size.tileIcon} />
      <View>
        <Txt variant="heading">{title}</Txt>
        <Txt variant="small" numberOfLines={1}>
          {detail}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: size.tile,
    justifyContent: 'space-between',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: theme.panel,
  },
  pressed: { opacity: 0.7 },
  art: { position: 'absolute', right: -space.md, top: -space.md, opacity: 0.25 },
});
