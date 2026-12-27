import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useLaunchOver } from '../lib/launch';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Mark } from './Logo';
import Svg, { Path } from 'react-native-svg';
import { theme } from '../lib/theme';

const native = Platform.OS !== 'web';
/** How far the pawn drifts up and down once it's flying, as a share of its height. */
const DRIFT = 0.03;
/** Where the pawn's base is, as a share of the mark's height. */
const NOZZLE = 0.64;

/** One flame: as wide as `from` at the nozzle, swelling a little, then closing to a point at `length`. All shares of the box. */
const flame = (width: number, height: number, from: number, length: number) => {
  const at = (x: number, y: number) => `${(0.5 + x) * width} ${y * length * height}`;
  return `M ${at(-from, 0)} C ${at(-from * 1.5, 0.24)} ${at(-from * 0.55, 0.6)} ${at(0, 1)} C ${at(from * 0.55, 0.6)} ${at(from * 1.5, 0.24)} ${at(from, 0)} Z`;
};

/** The flame under the pawn, in the logo's flat colours. */
function Exhaust({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Path d={flame(width, height, 0.25, 1)} fill={theme.blunder} />
      <Path d={flame(width, height, 0.14, 0.66)} fill={theme.accent} />
    </Svg>
  );
}

/** The pawn in flight: it rises into place, then hovers on its exhaust. Still when Reduce Motion is on. */
export function Rocket({ size }: { size: number }) {
  const reduce = useReduceMotion();
  const ready = useLaunchOver();
  const [rise] = useState(() => new Animated.Value(0));
  const [hover] = useState(() => new Animated.Value(0));
  const [flicker] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduce === null || !ready) return;
    if (reduce) {
      rise.setValue(1);
      return;
    }
    const swing = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence(
          [1, 0].map((toValue) => Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: native })),
        ),
      );
    const run = Animated.parallel([
      Animated.timing(rise, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      swing(hover, 1700),
      swing(flicker, 160),
    ]);
    run.start();
    return () => run.stop();
  }, [reduce, ready, rise, hover, flicker]);

  const lift = rise.interpolate({ inputRange: [0, 1], outputRange: [size * 0.9, 0] });
  const drift = hover.interpolate({ inputRange: [0, 1], outputRange: [0, -size * DRIFT] });
  return (
    <Animated.View style={[styles.rocket, { opacity: rise, transform: [{ translateY: lift }, { translateY: drift }] }]}>
      {/* The plume starts behind the pawn's base, so there's never a gap between them. */}
      <Animated.View style={[styles.plume, { marginTop: size * NOZZLE, transform: [{ scaleY: flicker.interpolate({ inputRange: [0, 1], outputRange: [0.93, 1] }) }] }]}>
        <Exhaust width={size * 0.56} height={size * 0.95} />
      </Animated.View>
      <View style={styles.pawn}>
        <Mark size={size} flame={false} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rocket: { alignItems: 'center' },
  plume: { transformOrigin: 'top' },
  pawn: { position: 'absolute', top: 0 },
});
