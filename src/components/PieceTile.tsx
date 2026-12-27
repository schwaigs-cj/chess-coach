import type { PieceSymbol } from 'chess.js';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { radius, size, space, theme } from '../lib/theme';
import { PIECE_SVG } from './pieceSvgs';
import { Txt } from './Txt';

/** The piece as a flat shape: the classic black set in one colour, its fine lines cut out in the tile's. */
const shape = (piece: PieceSymbol, ink: string, tile: string) =>
  PIECE_SVG[`b${piece}`].replace(/#(fff(fff)?|ececec)\b/gi, tile).replace(/#(000000|000)\b/g, ink);

type Props = { /** Stand along the bottom of the tile, on the right. */ pieces: PieceSymbol[]; /** One of `theme.feature`. */ color: string; /** Takes a whole row. Otherwise two go to a row. */ wide?: boolean; title: string; onPress: () => void; testID?: string };

/** A way to practise on Home: a block of the feature's colour with the classic pieces standing in it. */
export function PieceTile({ pieces, color, wide, title, onPress, testID }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.tile, wide ? styles.wide : styles.half, { backgroundColor: color }, pressed && styles.pressed]}
    >
      <View style={styles.pieces} aria-hidden importantForAccessibility="no-hide-descendants">
        {pieces.map((piece) => (
          <SvgXml key={piece} xml={shape(piece, theme.accentText, color)} width={size.tilePiece} height={size.tilePiece} />
        ))}
      </View>
      <Txt variant="title" color={theme.accentText}>
        {title}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.lg, padding: space.lg, overflow: 'hidden', height: size.tile },
  half: { flexGrow: 1, flexBasis: '45%', },
  wide: { width: '100%' },
  pressed: { opacity: 0.8 },
  // The art has some empty space under each piece, so this puts their feet on the edge.
  pieces: { position: 'absolute', right: 0, bottom: -space.md, flexDirection: 'row' },
});
