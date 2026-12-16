import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { theme } from '../lib/theme';

// The mark: "??" (chess notation for a blunder) struck out. The geometry is
// the same as scripts/make-icons.mjs, which builds the icon files; keep the
// two in step.
const STRIKE = 'M 150 694 L 874 524';
const hook = (cx: number) =>
  `M ${cx - 96} 380 A 96 96 0 1 1 ${cx + 68} 448 C ${cx + 30} 486 ${cx} 512 ${cx} 590`;

type MarkProps = { size?: number; /** Colour behind the mark, for the gap around the strike. */ on?: string };

export function Mark({ size = 28, on = theme.panel }: MarkProps) {
  return (
    <Svg width={size} height={size} viewBox="120 150 784 724" accessibilityLabel="Blunder Buster">
      <G fill="none" strokeWidth={88} strokeLinecap="round" strokeLinejoin="round">
        {[348, 676].map((cx) => (
          <G key={cx}>
            <Path d={hook(cx)} stroke={theme.blunder} />
            <Circle cx={cx} cy={778} r={54} fill={theme.blunder} />
          </G>
        ))}
        <Path d={STRIKE} stroke={on} strokeWidth={128} />
        <Path d={STRIKE} stroke={theme.accent} strokeWidth={76} />
      </G>
    </Svg>
  );
}

/** The mark with the name beside it. "Buster" takes the brand teal. */
export function Logo({ size = 28, on }: MarkProps) {
  return (
    <View style={styles.row} accessibilityRole="header" accessibilityLabel="Blunder Buster">
      <Mark size={size} on={on} />
      <Text style={[styles.word, { fontSize: size * 0.68 }]}>
        Blunder <Text style={styles.buster}>Buster</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  word: { color: theme.text, fontWeight: '800', letterSpacing: -0.3 },
  buster: { color: theme.accent },
});
