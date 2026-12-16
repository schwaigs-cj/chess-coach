import { SvgXml } from 'react-native-svg';
import type { Color, PieceSymbol } from 'chess.js';
import { PIECE_SVG } from './pieceSvgs';

type Props = { type: PieceSymbol; color: Color; size: number };

export function Piece({ type, color, size }: Props) {
  return <SvgXml xml={PIECE_SVG[color + type]} width={size} height={size} />;
}
