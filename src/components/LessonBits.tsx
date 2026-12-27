import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { radius, size, space, theme, type } from '../lib/theme';

// Small pieces of the lesson screens: a step bar, a before/after chances bar
// and a one-shot burst for finishing.

/** A row of segments: done (amber), current (lighter), to come (track). */
export function StepBar({ total, done, testID }: { total: number; done: number; testID?: string }) {
  return (
    <View style={styles.steps} testID={testID} accessibilityLabel={`Step ${Math.min(done + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[styles.step, i < done && { backgroundColor: theme.accent }, i === done && { backgroundColor: theme.surfaceHigh }]}
        />
      ))}
    </View>
  );
}

/** A thin filled bar for unit and overall progress. */
export function Meter({ value, color = theme.accent }: { value: number; color?: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

/** Winning chances before and after a move, as two labelled bars. */
export function ChancesSwing({ before, after, beforeLabel, afterLabel }: { before: number; after: number; beforeLabel: string; afterLabel: string }) {
  const rows = [
    { label: beforeLabel, value: before, color: theme.accent },
    { label: afterLabel, value: after, color: after < before - 5 ? theme.blunder : theme.accent },
  ];
  return (
    <View style={styles.swing}>
      {rows.map((row) => (
        <View key={row.label} style={styles.swingRow}>
          <Text style={styles.swingLabel}>{row.label}</Text>
          <View style={{ flex: 1 }}>
            <Meter value={row.value / 100} color={row.color} />
          </View>
          <Text style={styles.swingValue}>{Math.round(row.value)}%</Text>
        </View>
      ))}
    </View>
  );
}

const SPARKS = 18;
const SPARK_COLORS = [theme.accent, theme.blunder, theme.lesson];

/**
 * A single burst of sparks behind a finish card: the rocket pawn's exhaust,
 * once. Skipped when Reduce Motion is on.
 */
export function Burst() {
  const [progress] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(false);
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARKS }, (_, i) => {
        const angle = (i / SPARKS) * Math.PI * 2 + (i % 2 ? 0.15 : -0.1);
        const reach = 70 + ((i * 37) % 60);
        return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach - 20, color: SPARK_COLORS[i % 3], size: 6 + (i % 3) * 2 };
      }),
    [],
  );

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (!live) return;
        setReduce(on);
        if (!on)
          Animated.timing(progress, {
            toValue: 1,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: Platform.OS !== 'web',
          }).start();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [progress]);

  if (reduce) return null;
  return (
    <View pointerEvents="none" style={styles.burst}>
      {sparks.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: s.size,
            height: s.size,
            borderRadius: radius.sm,
            backgroundColor: s.color,
            opacity: progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, s.dx] }) },
              { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, s.dy] }) },
              { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 120}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: space.xs, width: '100%' },
  step: { flex: 1, height: size.bar, borderRadius: radius.pill, backgroundColor: theme.border },
  track: { height: size.bar, borderRadius: radius.pill, backgroundColor: theme.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  swing: { gap: space.sm },
  swingRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swingLabel: { ...type.small, color: theme.textDim, width: 92 },
  swingValue: { ...type.small, color: theme.text, fontWeight: '700', width: 40, textAlign: 'right' },
  burst: { position: 'absolute', top: 40, left: 0, right: 0, alignItems: 'center', height: 0 },
});
