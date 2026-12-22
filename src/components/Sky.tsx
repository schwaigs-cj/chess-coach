import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import { theme } from '../lib/theme';

// The backdrop of Home and the first-login tour: a night sky over a
// chessboard that runs to the horizon. Drawn, so it fits any screen.

/** How far away each line across the board is, nearest first. */
const DEPTHS = [1, 1.22, 1.5, 1.9, 2.5, 3.4, 5, 8, 14];
const COLUMNS = 7;
const COLUMN_WIDTH = 0.26;
const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: ((i * 97) % 101) / 101,
  y: ((i * 53) % 89) / 89,
  r: 0.6 + (i % 4) * 0.35,
  opacity: 0.25 + (i % 5) * 0.14,
}));

/** Ids for gradients. Web keeps every open screen in one page, so two skies can't share them. */
const useSvgId = () => useId().replace(/[^\w-]/g, '');

type Props = {
  width: number;
  height: number;
  /** Where things sit, as shares of the width and height. */
  horizon?: number;
  glowX?: number;
  glowY?: number;
  glow?: string;
  /** How strongly the board shows. Lower it where text sits on top. */
  floor?: number;
};

export function Sky({ width, height, horizon = 0.62, glowX = 0.5, glowY = 0.4, glow = theme.accent, floor = 1 }: Props) {
  const id = useSvgId();
  const line = height * horizon;
  const point = (column: number, depth: number) =>
    `${width / 2 + (column * COLUMN_WIDTH * width) / depth},${line + (height - line) / depth}`;
  const tiles = DEPTHS.slice(1).flatMap((far, row) =>
    Array.from({ length: COLUMNS * 2 }, (_, i) => i - COLUMNS)
      .filter((column) => (row + column) % 2 === 0)
      .map((column) => {
        const near = DEPTHS[row];
        return {
          key: `${row}/${column}`,
          opacity: (0.32 - row * 0.03) * floor,
          points: [point(column, near), point(column + 1, near), point(column + 1, far), point(column, far)].join(' '),
        };
      }),
  );
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.sky.top} />
          <Stop offset="0.55" stopColor={theme.sky.middle} />
          <Stop offset="1" stopColor={theme.ink} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={glow} stopOpacity={0.6} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.bg} stopOpacity={0} />
          <Stop offset="1" stopColor={theme.bg} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id}-sky)`} />
      {STARS.map((s) => (
        <Circle key={s.x} cx={s.x * width} cy={s.y * line} r={s.r} fill={theme.sky.star} opacity={s.opacity} />
      ))}
      <Ellipse cx={width * glowX} cy={height * glowY} rx={width * 0.62} ry={height * 0.42} fill={`url(#${id}-glow)`} />
      {tiles.map(({ key, ...tile }) => (
        <Polygon key={key} {...tile} fill={glow} />
      ))}
      <Line x1={0} x2={width} y1={line} y2={line} stroke={glow} strokeWidth={1} opacity={0.5} />
      <Rect y={height * 0.84} width={width} height={height * 0.16 + 1} fill={`url(#${id}-fade)`} />
    </Svg>
  );
}

/** The exhaust under the rocket pawn. */
export function Exhaust({ width, height }: { width: number; height: number }) {
  const id = useSvgId();
  const x = (share: number) => share * width;
  const y = (share: number) => share * height;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.lesson} stopOpacity={0.95} />
          <Stop offset="0.3" stopColor={theme.blunder} stopOpacity={0.7} />
          <Stop offset="1" stopColor={theme.blunder} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path
        d={`M ${x(0.36)} 0 C ${x(0.3)} ${y(0.4)} 0 ${y(0.7)} 0 ${height} H ${width} C ${width} ${y(0.7)} ${x(0.7)} ${y(0.4)} ${x(0.64)} 0 Z`}
        fill={`url(#${id})`}
      />
    </Svg>
  );
}
