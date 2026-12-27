import type { PieceSymbol } from 'chess.js';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { radius, size, space, theme } from '../lib/theme';
import { PIECE_SVG } from './pieceSvgs';
import { Txt } from './Txt';

/** The piece as a flat shape: the classic black set in one colour, its fine lines cut out in the tile's. */
const shape = (piece: PieceSymbol, ink: string, tile: string) =>
  PIECE_SVG[`b${piece}`].replace(/#(fff(fff)?|ececec)\b/gi, tile).replace(/#(000000|000)\b/g, ink);

type Props = { piece: PieceSymbol; /** One of `theme.feature`. */ color: string; title: string; onPress: () => void; testID?: string };

/** A way to practise on Home: a block of the feature's colour with a big, faint piece running off its corner. Two go to a row. */
export function PieceTile({ piece, color, title, onPress, testID }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.tile, { backgroundColor: color }, pressed && styles.pressed]}
    >
      <View style={styles.piece} aria-hidden importantForAccessibility="no-hide-descendants">
        <SvgXml xml={shape(piece, theme.accentText, color)} width={size.tilePiece} height={size.tilePiece} />
      </View>
      <Txt variant="title" color={theme.accentText}>
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.lg, padding: space.lg, overflow: 'hidden', height: size.tile, flexGrow: 1, flexBasis: '45%' },
  pressed: { opacity: 0.8 },
  // Big enough to run off the corner, low enough to clear the name, and faint so the name comes first.
  piece: { position: 'absolute', right: -space.xl, bottom: -(space.xxl + space.xl), opacity: 0.3 },
});
