import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useBoardColor } from '../lib/boardColor';
import { cropOf, placed, sideFor } from '../lib/scenes/crop';
import type { Scene } from '../lib/scenes/scenes';
import type { BoardColor } from '../lib/settings';
import { radius, theme } from '../lib/theme';
import { BoardArrows } from './BoardArrows';
import { PIECE_SVG } from './pieceSvgs';

/** Units per square in the drawing: the piece art's own size. */
const UNIT = 45;
/** The piece art without its outer <svg>, so many pieces can share one drawing. */
const ART = Object.fromEntries(Object.entries(PIECE_SVG).map(([key, xml]) => [key, xml.slice(xml.indexOf('>', xml.indexOf('<svg')) + 1, xml.lastIndexOf('</svg>'))]));

type Props = {
  scene: Scene;
  width: number;
  cols?: number;
  rows?: number;
  /** Only for picking a board. Otherwise it's the one the player picked. */
  color?: BoardColor;
  /** Runs to the edges of whatever holds it, which rounds the corners. */
  bleed?: boolean;
};

/** A still picture of part of a position: the piece of the board that matters. Not for playing on. */
export function MiniBoard({ scene, width, color, bleed, ...rest }: Props) {
  const { fen, orientation, focus, arrow } = scene;
  const picked = useBoardColor();
  const squares = theme.boards[color ?? picked];
  let { cols = 4, rows = 4 } = rest;
  if (scene.all && cols === rows) cols = rows = sideFor(fen, orientation, cols);
  const crop = useMemo(() => cropOf(fen, orientation, cols, rows, focus), [fen, orientation, cols, rows, focus]);
  const xml = useMemo(() => {
    let dark = '';
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) if ((r + crop.row + c + crop.col) % 2 === 1) dark += `M${c * UNIT} ${r * UNIT}h${UNIT}v${UNIT}h-${UNIT}z`;
    const pieces = placed(fen, orientation)
      .map((p) => ({ ...p, col: p.col - crop.col, row: p.row - crop.row }))
      .filter((p) => p.col >= 0 && p.col < cols && p.row >= 0 && p.row < rows)
      .map((p) => `<g transform="translate(${p.col * UNIT} ${p.row * UNIT})">${ART[p.piece]}</g>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * UNIT} ${rows * UNIT}"><rect width="${cols * UNIT}" height="${rows * UNIT}" fill="${squares.light}"/><path d="${dark}" fill="${squares.dark}"/>${pieces.join('')}</svg>`;
  }, [fen, orientation, cols, rows, crop, squares]);
  const sq = width / cols;
  return (
    // The words beside it say what it shows, so screen readers skip the picture.
    <View style={[styles.board, bleed && styles.bleed, { width, height: sq * rows }]} aria-hidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={xml} width={width} height={sq * rows} />
      {arrow && (
        <View style={{ position: 'absolute', left: -crop.col * sq, top: -crop.row * sq }}>
          <BoardArrows arrows={[{ ...arrow, tone: 'alt' }]} size={sq * 8} orientation={orientation} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: radius.sm, overflow: 'hidden' },
  bleed: { borderRadius: 0 },
});
