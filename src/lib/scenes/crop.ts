import type { Color } from 'chess.js';

// Choosing which part of a board to show in a small picture of a position.

/** A piece at a column and row counted from the top left of the board as seen. */
export type Placed = { piece: string; col: number; row: number };

/** Every piece in a position, seen from one side. `piece` is the key used by PIECE_SVG, e.g. "wn". */
export function placed(fen: string, orientation: Color): Placed[] {
  const pieces: Placed[] = [];
  fen
    .split(' ')[0]
    .split('/')
    .forEach((rank, r) => {
      let c = 0;
      for (const ch of rank) {
        if (/\d/.test(ch)) {
          c += Number(ch);
          continue;
        }
        const piece = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase();
        pieces.push(orientation === 'w' ? { piece, col: c, row: r } : { piece, col: 7 - c, row: 7 - r });
        c++;
      }
    });
  return pieces;
}

/** Where a square ("e4") sits as seen from one side. */
export function squareAt(square: string, orientation: Color) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return orientation === 'w' ? { col: file, row: 8 - rank } : { col: 7 - file, row: rank - 1 };
}

/** The side of the smallest square window, from `least` up to the whole board, that holds every piece. */
export function sideFor(fen: string, orientation: Color, least: number) {
  const pieces = placed(fen, orientation);
  const cols = pieces.map((p) => p.col);
  const rows = pieces.map((p) => p.row);
  return Math.max(least, Math.max(...cols) - Math.min(...cols) + 1, Math.max(...rows) - Math.min(...rows) + 1);
}

/**
 * The top left corner of the `cols` by `rows` window worth showing: as many of
 * the `focus` squares as fit, then the most pieces, then
 * the nearest the middle, then the player's own side.
 */
export function cropOf(fen: string, orientation: Color, cols: number, rows: number, focus: readonly string[] = []) {
  const pieces = placed(fen, orientation);
  const must = focus.map((s) => squareAt(s, orientation));
  let best = { col: 0, row: 0 };
  let top = -Infinity;
  for (let row = 0; row <= 8 - rows; row++)
    for (let col = 0; col <= 8 - cols; col++) {
      const inside = (p: { col: number; row: number }) => p.col >= col && p.col < col + cols && p.row >= row && p.row < row + rows;
      const offCentre = Math.abs(col + cols / 2 - 4) + Math.abs(row + rows / 2 - 4);
      const score = must.filter(inside).length * 100 + pieces.filter(inside).length - offCentre / 10 + row / 100;
      if (score > top) {
        top = score;
        best = { col, row };
      }
    }
  return best;
}
