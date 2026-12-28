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
  /** Share of the width, from the left, with no stars, so none land on the words there. */
  clear?: number;
};

export function Sky({ width, height, horizon = 0.62, glowX = 0.5, glowY = 0.4, glow = theme.accent, floor = 1, clear = 0 }: Props) {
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
      {STARS.filter((s) => s.x >= clear).map((s) => (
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

/** One flame: as wide as `from` at the nozzle, swelling a little, then closing to a point at `length`. All shares of the box. */
const flame = (width: number, height: number, from: number, length: number) => {
  const at = (x: number, y: number) => `${(0.5 + x) * width} ${y * length * height}`;
  return `M ${at(-from, 0)} C ${at(-from * 1.5, 0.24)} ${at(-from * 0.55, 0.6)} ${at(0, 1)} C ${at(from * 0.55, 0.6)} ${at(from * 1.5, 0.24)} ${at(from, 0)} Z`;
};

/** The flame and trail under the rocket pawn: one plume, hottest at the nozzle, fading out behind. */
export function Exhaust({ width, height }: { width: number; height: number }) {
  const id = useSvgId();
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={`${id}-heat`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={theme.blunder} stopOpacity={0.5} />
          <Stop offset="1" stopColor={theme.blunder} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}-trail`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.blunder} />
          <Stop offset="0.4" stopColor={theme.blunder} stopOpacity={0.9} />
          <Stop offset="1" stopColor={theme.blunder} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}-flame`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.lesson} />
          <Stop offset="0.5" stopColor={theme.lesson} stopOpacity={0.9} />
          <Stop offset="1" stopColor={theme.lesson} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}-core`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={theme.text} />
          <Stop offset="1" stopColor={theme.text} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height * 0.32} rx={width / 2} ry={height * 0.32} fill={`url(#${id}-heat)`} />
      <Path d={flame(width, height, 0.21, 1)} fill={`url(#${id}-trail)`} />
      <Path d={flame(width, height, 0.13, 0.62)} fill={`url(#${id}-flame)`} />
      <Path d={flame(width, height, 0.07, 0.3)} fill={`url(#${id}-core)`} />
    </Svg>
  );
}
