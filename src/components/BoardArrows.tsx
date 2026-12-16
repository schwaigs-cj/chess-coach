import { StyleSheet } from 'react-native';
import Svg, { G, Path, Polygon } from 'react-native-svg';
import type { Color } from 'chess.js';

export type Tone = 'default' | 'green' | 'blue' | 'alt';
export type Arrow = { from: string; to: string; tone: Tone };

export const ARROW_COLOR: Record<Tone, string> = {
  default: '#ffaa00',
  green: '#9fcf3f',
  blue: '#48c1f9',
  alt: '#f84f3b',
};

export const MARK_COLOR: Record<Tone, string> = {
  default: 'rgba(235, 97, 80, 0.8)',
  green: 'rgba(172, 206, 89, 0.8)',
  blue: 'rgba(82, 176, 220, 0.8)',
  alt: 'rgba(255, 170, 0, 0.8)',
};

type Point = { x: number; y: number };

function centre(square: string, sq: number, orientation: Color): Point {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const col = orientation === 'w' ? file : 7 - file;
  const row = orientation === 'w' ? 7 - rank : rank;
  return { x: (col + 0.5) * sq, y: (row + 0.5) * sq };
}

function ArrowShape({ arrow, sq, orientation }: { arrow: Arrow; sq: number; orientation: Color }) {
  const a = centre(arrow.from, sq, orientation);
  const b = centre(arrow.to, sq, orientation);
  const dx = Math.round(Math.abs(b.x - a.x) / sq);
  const dy = Math.round(Math.abs(b.y - a.y) / sq);
  const knight = (dx === 1 && dy === 2) || (dx === 2 && dy === 1);

  // Knight moves bend: along the long side first, then turn.
  const corner: Point | null = knight ? (dy > dx ? { x: a.x, y: b.y } : { x: b.x, y: a.y }) : null;

  const unit = (from: Point, to: Point) => {
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / len, y: (to.y - from.y) / len };
  };

  const first = unit(a, corner ?? b);
  const last = unit(corner ?? a, b);
  const shaft = sq * 0.2;
  const headLength = sq * 0.38;
  const headWidth = sq * 0.5;

  const start = { x: a.x + first.x * sq * 0.36, y: a.y + first.y * sq * 0.36 };
  const neck = { x: b.x - last.x * headLength, y: b.y - last.y * headLength };
  const normal = { x: -last.y, y: last.x };

  const d =
    `M${start.x} ${start.y} ` + (corner ? `L${corner.x} ${corner.y} ` : '') + `L${neck.x} ${neck.y}`;
  const head = [
    `${b.x},${b.y}`,
    `${neck.x + (normal.x * headWidth) / 2},${neck.y + (normal.y * headWidth) / 2}`,
    `${neck.x - (normal.x * headWidth) / 2},${neck.y - (normal.y * headWidth) / 2}`,
  ].join(' ');
  const color = ARROW_COLOR[arrow.tone];

  // Opacity on the group, so the shaft and head don't darken where they overlap.
  return (
    <G opacity={0.8}>
      <Path d={d} stroke={color} strokeWidth={shaft} strokeLinejoin="miter" fill="none" />
      <Polygon points={head} fill={color} />
    </G>
  );
}

type Props = { arrows: Arrow[]; size: number; orientation: Color };

export function BoardArrows({ arrows, size, orientation }: Props) {
  if (arrows.length === 0) return null;
  return (
    <Svg width={size} height={size} style={styles.layer} pointerEvents="none">
      {arrows.map((arrow) => (
        <ArrowShape key={`${arrow.from}${arrow.to}`} arrow={arrow} sq={size / 8} orientation={orientation} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0 },
});
