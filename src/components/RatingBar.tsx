import { StyleSheet, View } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { Txt } from './Txt';

type Props = { from: number; to: number; at: number };

/** How far the rating is from one round number to the next, for the amber on Home. */
export function RatingBar({ from, to, at }: Props) {
  const left = to - at;
  const share = Math.max(0, Math.min(1, (at - from) / (to - from)));
  return (
    <View style={styles.all} accessible accessibilityRole="progressbar" accessibilityLabel={`${left} points to ${to}`} testID="home-goal">
      <View style={styles.row}>
        <Txt variant="label" color={theme.accentText}>
          {from}
        </Txt>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${share * 100}%` }]} />
        </View>
        <Txt variant="label" color={theme.accentText}>
          {to}
        </Txt>
      </View>
      <Txt variant="heading" color={theme.accentText}>
        {left} {left === 1 ? 'point' : 'points'} to {to}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { alignItems: 'center', gap: space.xs, width: size.ratingBar },
  row: { flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  track: { flex: 1, height: size.evalBar, borderRadius: radius.pill, backgroundColor: theme.accentTrack, overflow: 'hidden' },
  // Never thinner than it is tall, so it reads as a bar from the first point.
  fill: { height: '100%', minWidth: size.evalBar, borderRadius: radius.pill, backgroundColor: theme.accentText },
});
