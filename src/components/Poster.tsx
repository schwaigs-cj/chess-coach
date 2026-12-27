import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLaunchOver } from '../lib/launch';
import { space, theme } from '../lib/theme';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Mark, MARK_ASPECT, PAWN_SHARE } from './Logo';

const native = Platform.OS !== 'web';
/** The pawn height the flame was drawn for. Smaller pawns get a smaller flame. */
const DRAWN_AT = 241;
/** How far the flame reaches up behind the pawn's base, so there's never a gap. */
const TUCK = 12;

/**
 * The flame, from the pawn's base to the full width of the screen: coral outside, amber inside.
 * `k` is its size next to the one that was drawn. y = 0 is the bottom of the pawn.
 */
function plume(width: number, height: number, k: number) {
  const c = width / 2;
  const side = (x: number, right: boolean) => (right ? width - x : x);
  const outer = (r: boolean) => [side(c - 78.5 * k, r), 80 * k, side(c * 0.305, r), 106 * k, side(0, r), 128 * k].join(' ');
  const outerUp = (r: boolean) => [side(c * 0.305, r), 106 * k, side(c - 78.5 * k, r), 80 * k, side(c - 65.5 * k, r), 0].join(' ');
  const core = (r: boolean) => `C ${side(c - 44.5 * k, r)} ${92 * k} ${side(c * 0.51, r)} ${124 * k} ${side(c * 0.173, r)} ${154 * k} C ${side(c * 0.06, r)} ${164 * k} ${side(0, r)} ${178 * k} ${side(0, r)} ${194 * k}`;
  const coreUp = (r: boolean) => `C ${side(0, r)} ${178 * k} ${side(c * 0.06, r)} ${164 * k} ${side(c * 0.173, r)} ${154 * k} C ${side(c * 0.51, r)} ${124 * k} ${side(c - 44.5 * k, r)} ${92 * k} ${side(c - 36.5 * k, r)} 0`;
  return {
    coral: `M ${c - 65.5 * k} ${-TUCK} V 0 C ${outer(false)} V ${height} H ${width} V ${128 * k} C ${outerUp(true)} V ${-TUCK} Z`,
    amber: `M ${c - 36.5 * k} ${-TUCK} V 0 ${core(false)} V ${height} H ${width} V ${194 * k} ${coreUp(true)} V ${-TUCK} Z`,
  };
}

type Props = {
  width: number;
  /** Height of the pawn. */
  pawn: number;
  /** Sits in the flame, under the pawn. */
  children: ReactNode;
};

/**
 * The top of Home: the pawn taking off on a flame as wide as the screen. The
 * amber runs on into whatever comes under it. The pawn rises out of the amber
 * once when the app opens, and is simply there when Reduce Motion is on.
 */
export function Poster({ width, pawn, children }: Props) {
  const reduce = useReduceMotion();
  const ready = useLaunchOver();
  const [rise] = useState(() => new Animated.Value(0));
  const [bottom, setBottom] = useState(0);
  const k = pawn / DRAWN_AT;
  const mark = pawn / PAWN_SHARE;
  // The flame has to reach past the bottom edge while the pawn is still up.
  const { coral, amber } = plume(width, bottom, k);

  useEffect(() => {
    if (reduce === null || !ready) return;
    if (reduce) {
      rise.setValue(1);
      return;
    }
    const run = Animated.timing(rise, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [reduce, ready, rise]);

  const up = { transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [bottom, 0] }) }] };
  return (
    <View style={styles.stage} onLayout={(e) => setBottom(e.nativeEvent.layout.height)}>
      <Animated.View
        style={[StyleSheet.absoluteFill, up]}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        {bottom > 0 && (
          <Svg width={width} height={bottom - pawn + TUCK} viewBox={`0 ${-TUCK} ${width} ${bottom - pawn + TUCK}`} style={{ position: 'absolute', top: pawn - TUCK }}>
            <Path d={coral} fill={theme.blunder} />
            <Path d={amber} fill={theme.accent} />
          </Svg>
        )}
        <View style={{ position: 'absolute', left: (width - mark * MARK_ASPECT) / 2 }}>
          <Mark size={mark} flame={false} />
        </View>
      </Animated.View>
      {/* The words ride up with the flame they sit in. */}
      <Animated.View style={[styles.words, { paddingTop: pawn + 104 * k + space.sm }, up]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Clips the pawn until it has risen out of the amber below.
  stage: { overflow: 'hidden' },
  words: { alignItems: 'center' },
});
