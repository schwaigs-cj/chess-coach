import { StyleSheet, View } from 'react-native';
import { radius, theme } from '../lib/theme';
import { Piece } from './Piece';

const SQUARES = 8;

type Props = { /** How far along, 0 to 1. */ value: number; width: number; label: string };

/** Progress to the next milestone as a pawn's walk to promotion: eight squares, with a queen on the last. */
export function RankClimb({ value, width, label }: Props) {
  const at = Math.min(SQUARES - 1, Math.max(0, Math.floor(value * SQUARES)));
  const sq = Math.floor(width / SQUARES);
  return (
    <View style={styles.rank} accessible accessibilityRole="progressbar" accessibilityLabel={label} testID="home-climb">
      {Array.from({ length: SQUARES }, (_, i) => (
        <View
          key={i}
          style={[
            styles.square,
            { width: sq, height: sq, backgroundColor: i < at ? theme.accent : i % 2 ? theme.board.light : theme.board.dark },
          ]}
        >
          {i === at ? (
            <Piece type="p" color="w" size={sq} />
          ) : i === SQUARES - 1 ? (
            <View style={styles.ahead}>
              <Piece type="q" color="w" size={sq} />
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rank: { flexDirection: 'row', alignSelf: 'flex-start', borderRadius: radius.sm, overflow: 'hidden' },
  square: { alignItems: 'center', justifyContent: 'center' },
  ahead: { opacity: 0.55 },
});
