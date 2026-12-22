import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { Color } from 'chess.js';
import { CLASS_COLOR } from '../lib/analysis/explain';
import { winPercent } from '../lib/analysis/math';
import type { GameAnalysis } from '../lib/analysis/types';
import { radius, size, theme } from '../lib/theme';

type GraphProps = {
  analysis: GameAnalysis;
  /** How many moves are on the board (0 = start). */
  ply: number;
  userColor: Color;
  width: number;
  height?: number;
  onSelect: (ply: number) => void;
};

/** White's winning chances across the game; tap anywhere to jump to that move. */
export function EvalGraph({ analysis, ply, userColor, width, height = 70, onSelect }: GraphProps) {
  const points = analysis.evals.map((e) => winPercent(e));
  const last = Math.max(1, points.length - 1);
  const x = (i: number) => (i / last) * width;
  const y = (win: number) => height - (win / 100) * height;

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(' ');
  const area = `${line} L${width} ${height} L0 ${height} Z`;
  const marks = analysis.moves.filter(
    (m) => m.color === userColor && (m.cls === 'mistake' || m.cls === 'blunder'),
  );

  return (
    <Pressable
      onPress={(event) => onSelect(Math.round((event.nativeEvent.locationX / width) * last))}
      accessibilityLabel="Evaluation graph"
    >
      <View pointerEvents="none">
        <Svg width={width} height={height}>
          <Rect width={width} height={height} fill={theme.border} rx={radius.sm} />
          <Path d={area} fill={theme.text} />
          <Line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke={theme.textMuted} strokeWidth={1} />
          {marks.map((m) => (
            <Circle
              key={m.ply}
              cx={x(m.ply + 1)}
              cy={y(points[m.ply + 1])}
              r={3.5}
              fill={CLASS_COLOR[m.cls]}
              stroke={theme.panel}
              strokeWidth={1}
            />
          ))}
          <Line x1={x(ply)} x2={x(ply)} y1={0} y2={height} stroke={theme.grade.mistake} strokeWidth={2} />
        </Svg>
      </View>
    </Pressable>
  );
}

/** Vertical bar: the white part is White's share of the winning chances. */
export function EvalBar({ win, height, flipped }: { win: number; height: number; flipped: boolean }) {
  const white = (win / 100) * height;
  return (
    <View
      style={{ width: size.evalBar, height, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: theme.border }}
      accessibilityLabel={`White winning chances ${Math.round(win)} percent`}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: white,
          backgroundColor: theme.text,
          ...(flipped ? { top: 0 } : { bottom: 0 }),
        }}
      />
    </View>
  );
}
