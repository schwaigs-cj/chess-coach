import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { launchOver } from '../lib/launch';
import { theme } from '../lib/theme';
import { Mark } from './Logo';

const native = Platform.OS !== 'web';
const ROCKET = 150; // height of the pawn on the launch screen
const TRAIL = 46; // the two colour bands that follow the curtain's edge

/**
 * The opening animation: the pawn sits on a dark curtain, rumbles, then
 * rockets up the screen and pulls the curtain off after it, wiping the app
 * into view from the bottom. Shown once, when the app starts.
 *
 * With Reduce Motion on, the curtain simply fades.
 */
export function LaunchScreen() {
  const { height } = useWindowDimensions();
  const [done, setDone] = useState(false);
  const rumble = useRef(new Animated.Value(0)).current;
  const rocket = useRef(new Animated.Value(0)).current;
  const curtain = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      if (cancelled) return;
      setDone(true);
      launchOver();
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          Animated.timing(fade, { toValue: 0, duration: 250, delay: 500, useNativeDriver: native }).start(finish);
          return;
        }
        const shake = (to: number) =>
          Animated.timing(rumble, { toValue: to, duration: 55, useNativeDriver: native });
        Animated.sequence([
          Animated.delay(350),
          // Engines on: a short rumble on the pad.
          Animated.sequence([shake(1), shake(-1), shake(1), shake(-1), shake(1), shake(0)]),
          Animated.parallel([
            Animated.timing(rocket, {
              toValue: 1,
              duration: 620,
              easing: Easing.in(Easing.cubic),
              useNativeDriver: native,
            }),
            // The curtain leaves a beat after the pawn, as if pulled by it.
            Animated.timing(curtain, {
              toValue: 1,
              duration: 560,
              delay: 170,
              easing: Easing.in(Easing.quad),
              useNativeDriver: native,
            }),
          ]),
        ]).start(finish);
      });
    return () => {
      cancelled = true;
    };
  }, [rumble, rocket, curtain, fade]);

  if (done) return null;

  const up = (value: Animated.Value, distance: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="launch-screen">
      <Animated.View
        style={[styles.curtain, { opacity: fade, transform: [{ translateY: up(curtain, height + TRAIL) }] }]}
      >
        <View style={styles.trailAmber} />
        <View style={styles.trailCoral} />
      </Animated.View>
      <Animated.View
        style={[
          styles.rocket,
          {
            opacity: fade,
            transform: [
              { translateY: up(rocket, height / 2 + ROCKET) },
              { translateX: rumble.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }) },
            ],
          },
        ]}
      >
        <Mark size={ROCKET} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  curtain: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.ink },
  // The bands hang below the curtain, so they sweep up the screen behind it.
  trailAmber: { position: 'absolute', left: 0, right: 0, top: '100%', height: 30, backgroundColor: theme.accent },
  trailCoral: { position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 30, height: 16, backgroundColor: theme.blunder },
  rocket: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
});
