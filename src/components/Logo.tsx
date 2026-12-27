import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { G, Path } from 'react-native-svg';
import { font, size as sizes, theme } from '../lib/theme';

// The mark: the pawn you play with, taking off like a rocket. It's drawn on the
// piece art's own 45-unit grid. scripts/make-icons.mjs has the same shapes and
// builds the icon files; keep the two in step.
const PAWN =
  'M 19.6 19.4 A 5.6 5.6 0 1 1 25.4 19.4 L 29.8 21.5 L 28.8 24.2 H 25.6 C 26 28.8 28.4 30.9 31 32.6 C 33.4 34.2 34 36.4 34 39.5 H 11 C 11 36.4 11.6 34.2 14 32.6 C 16.6 30.9 19 28.8 19.4 24.2 H 16.2 L 15.2 21.5 Z';
const FLAME = 'M 14.7 39 C 14.7 46.5 19.6 50.5 22.5 57.5 C 25.4 50.5 30.3 46.5 30.3 39 Z';
const FLAME_CORE = 'M 18.4 39 C 18.4 44 21 46.6 22.5 51 C 24 46.6 26.6 44 26.6 39 Z';

/** Width of the mark as a share of its height. */
export const MARK_ASPECT = 25 / 49.5;
/** The pawn's share of the mark's height; the rest is flame. */
export const PAWN_SHARE = 32.25 / 49.5;

type MarkProps = { /** Height in points; the mark is about half as wide. */ size?: number; flame?: boolean };

export function Mark({ size = 28, flame = true }: MarkProps) {
  return (
    <Svg width={size * MARK_ASPECT} height={size} viewBox="10 8 25 49.5" accessibilityLabel="Blunder Buster">
      {flame && (
        <G>
          <Path d={FLAME} fill={theme.blunder} />
          <Path d={FLAME_CORE} fill={theme.accent} />
        </G>
      )}
      {/* The outline takes the pawn's own colour, so the shape is the piece's full size. */}
      <Path d={PAWN} fill={theme.text} stroke={theme.text} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}

/** The mark with the name beside it. "Buster" takes the brand amber. */
export function Logo({ size = 30 }: MarkProps) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Blunder Buster">
      <Mark size={size} />
      <Text style={[styles.word, { fontSize: size * 0.68 }]}>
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
  word: { color: theme.text, fontFamily: font.heavy },
  buster: { color: theme.accent },
});
