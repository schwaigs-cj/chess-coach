import Svg, { Circle, G, Path } from 'react-native-svg';
import type { Color, PieceSymbol } from 'chess.js';

// Original placeholder piece art, drawn on a 45x45 grid. Swap for a licensed
// set later by replacing the shapes below.

const BASE = 'M10 39 h25 v-3 h-25 z M12 36 h21 l-2 -4 h-17 z';

const BODY: Record<PieceSymbol, string> = {
  p: 'M17 32 C17 25 20 23 20 19 h5 C25 23 28 25 28 32 z',
  r: 'M12 9 h5 v3 h3 v-3 h5 v3 h3 v-3 h5 v8 l-3 3 v9 l3 3 h-21 l3 -3 v-9 l-3 -3 z',
  n: 'M14 32 C14 24 18 21 19 17 L14 20 L11 17 L17 9 L20 6 L21 9 C28 9 33 15 33 24 L33 32 z',
  b: 'M22.5 8 C28 13 30 18 30 22 C30 26 27 28 26 32 h-7 C18 28 15 26 15 22 C15 18 17 13 22.5 8 z',
  q: 'M9 14 l5 12 h17 l5 -12 l-7 7 l-2 -10 l-4.5 9 l-4.5 -9 l-2 10 z M14 26 h17 l-1 6 h-15 z',
  k: 'M21 4 h3 v3 h3 v3 h-3 v4 h-3 v-4 h-3 v-3 h3 z M22.5 14 C30 12 36 16 34 23 C33 27 31 29 30 32 h-15 C14 29 12 27 11 23 C9 16 15 12 22.5 14 z',
};

const DOTS: Partial<Record<PieceSymbol, [number, number, number][]>> = {
  p: [[22.5, 14, 5.5]],
  b: [[22.5, 6.5, 2]],
  q: [
    [9, 12.5, 2],
    [18, 9.5, 2],
    [27, 9.5, 2],
    [36, 12.5, 2],
  ],
};

const DETAIL: Partial<Record<PieceSymbol, string>> = {
  b: 'M22.5 15 v8 M19 19 h7',
  r: 'M15 20 h15 M15 29 h15',
  q: 'M14 26 h17',
  k: 'M15 27 h15',
};

type Props = { type: PieceSymbol; color: Color; size: number };

export function Piece({ type, color, size }: Props) {
  const fill = color === 'w' ? '#f9f9f7' : '#454340';
  const stroke = color === 'w' ? '#3a3835' : '#161513';
  const detail = color === 'w' ? '#3a3835' : '#d9d7d2';
  return (
    <Svg width={size} height={size} viewBox="0 0 45 45">
      <G fill={fill} stroke={stroke} strokeWidth={1.4} strokeLinejoin="round">
        <Path d={BODY[type]} />
        {DOTS[type]?.map(([cx, cy, r], i) => <Circle key={i} cx={cx} cy={cy} r={r} />)}
        <Path d={BASE} />
      </G>
      {DETAIL[type] && (
        <Path d={DETAIL[type]} stroke={detail} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      )}
      {type === 'n' && <Circle cx={18.5} cy={12.5} r={1.3} fill={detail} />}
    </Svg>
  );
}
