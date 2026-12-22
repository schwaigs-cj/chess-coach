import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useLaunchOver } from '../lib/launch';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Mark } from './Logo';
import { Exhaust } from './Sky';

const native = Platform.OS !== 'web';
/** How far the pawn drifts up and down once it's flying, as a share of its height. */
const DRIFT = 0.03;
/** Where the pawn's base is, as a share of the mark's height. */
const NOZZLE = 0.64;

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
