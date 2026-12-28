import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { size as sizes, theme } from '../lib/theme';

// The mark: a pawn taking off like a rocket. The geometry is the same as
// scripts/make-icons.mjs, which builds the icon files; keep the two in step.
const BODY = 'M 446 488 C 446 620 392 700 346 764 H 678 C 632 700 578 620 578 488 Z';
const FLAME = 'M 392 866 C 392 980 466 1040 512 1150 C 558 1040 632 980 632 866 Z';
const FLAME_CORE = 'M 448 866 C 448 940 488 980 512 1050 C 536 980 576 940 576 866 Z';

/** Width of the mark as a share of its height. */
export const MARK_ASPECT = 472 / 994;

type MarkProps = { /** Height in points; the mark is about half as wide. */ size?: number; flame?: boolean };

export function Mark({ size = 28, flame = true }: MarkProps) {
  return (
    <Svg width={size * MARK_ASPECT} height={size} viewBox="276 176 472 994" accessibilityLabel="Blunder Buster">
      {flame && (
        <G>
          <Path d={FLAME} fill={theme.blunder} />
          <Path d={FLAME_CORE} fill={theme.grade.inaccuracy} />
        </G>
      )}
      <G fill={theme.text}>
        <Circle cx={512} cy={318} r={122} />
        <Rect x={384} y={440} width={256} height={52} rx={22} />
        <Path d={BODY} />
        <Rect x={296} y={756} width={432} height={92} rx={30} />
      </G>
    </Svg>
  );
}

/** The mark with the name beside it. "Buster" takes the brand teal. */
export function Logo({ size = 30 }: MarkProps) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Blunder Buster">
      <Mark size={size} />
      <Text style={[styles.word, { fontSize: size * 0.62 }]}>
        Blunder <Text style={styles.buster}>Buster</Text>
      </Text>
    </View>
  );
}

/** The mark in the top bar: takes you back to Home from any screen. */
export function HomeButton() {
  return (
    <Pressable
      onPress={() => router.dismissTo('/')}
      accessibilityRole="button"
      accessibilityLabel="Home"
      testID="home-button"
      style={({ pressed }) => [styles.home, pressed && styles.pressed]}
    >
      <Mark />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  home: { width: sizes.tap, height: sizes.tap, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  word: { color: theme.text, fontWeight: '800', letterSpacing: -0.3 },
  buster: { color: theme.accent },
});
