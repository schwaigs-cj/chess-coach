import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import type { Phase } from './types';

// Small, deliberately simple pattern checks used to label mistakes. They look
// one move deep: enough to tell "you left a piece hanging" from "you walked
// into a fork", not a substitute for the engine.

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

export const PIECE_NAME: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const other = (color: Color): Color => (color === 'w' ? 'b' : 'w');

export function parseUci(uci: string) {
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] };
}

/** Plays a UCI move on a copy of the position; null if it isn't legal. */
export function applyUci(fen: string, uci: string) {
  const chess = new Chess(fen);
  try {
    const move = chess.move(parseUci(uci));
    return { chess, move };
  } catch {
    return null;
  }
}

export function sanOf(fen: string, uci: string | undefined) {
  return uci ? applyUci(fen, uci)?.move.san : undefined;
}

/** The UCI form of a move written in normal notation; undefined if it isn't legal. */
export function uciOf(fen: string, san: string) {
  try {
    const move = new Chess(fen).move(san);
    return move.from + move.to + (move.promotion ?? '');
  } catch {
    return undefined;
  }
}

/**
 * Material a capture wins outright, in pawns: the whole piece if nothing can
 * recapture, otherwise the difference when a cheaper piece takes a dearer one.
 * Zero for non-captures and even trades.
 */
export function materialWonBy(fen: string, uci: string) {
  const played = applyUci(fen, uci);
  if (!played?.move.captured) return 0;
  const { chess, move } = played;
  const victim = VALUE[move.captured!];
  const attacker = VALUE[move.promotion ?? move.piece];
  const recapturers = chess.attackers(move.to, chess.turn());
  return recapturers.length === 0 ? victim : Math.max(0, victim - attacker);
}

const STEPS: Record<string, [number, number][]> = {
  n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]],
  k: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
};
const RAYS: Record<string, [number, number][]> = {
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]],
};

const at = (file: number, rank: number) =>
  file >= 0 && file < 8 && rank >= 0 && rank < 8
    ? ((String.fromCharCode(97 + file) + (rank + 1)) as Square)
    : null;

/** Squares the piece on `square` attacks, stopping at the first piece on each line. */
export function attacksFrom(chess: Chess, square: Square): Square[] {
  const piece = chess.get(square);
  if (!piece) return [];
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const out: Square[] = [];
  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? 1 : -1;
    for (const df of [-1, 1]) {
      const sq = at(file + df, rank + dir);
      if (sq) out.push(sq);
    }
  } else if (STEPS[piece.type]) {
    for (const [df, dr] of STEPS[piece.type]) {
      const sq = at(file + df, rank + dr);
      if (sq) out.push(sq);
    }
  } else {
    for (const [df, dr] of RAYS[piece.type]) {
      for (let i = 1; i < 8; i++) {
        const sq = at(file + df * i, rank + dr * i);
        if (!sq) break;
        out.push(sq);
        if (chess.get(sq)) break;
      }
    }
  }
  return out;
}

/**
 * Whether the move creates a fork: the moved piece ends up attacking two or
 * more enemy pieces that each matter (the king, something worth more than the
 * attacker, or something undefended) and can't simply be taken for free itself.
 */
export function isFork(fen: string, uci: string) {
  const played = applyUci(fen, uci);
  if (!played) return false;
  const { chess, move } = played;
  const mover = move.color;
  const forker = VALUE[move.promotion ?? move.piece];

  const takers = chess.attackers(move.to, other(mover));
  if (takers.length > 0) {
    const defended = chess.attackers(move.to, mover).length > 0;
    const cheapest = Math.min(...takers.map((sq) => VALUE[chess.get(sq)!.type]));
    if (!defended || cheapest < forker) return false;
  }

  let targets = 0;
  for (const sq of attacksFrom(chess, move.to)) {
    const target = chess.get(sq);
    if (!target || target.color === mover) continue;
    const undefended = chess.attackers(sq, target.color).length === 0;
    if (target.type === 'k' || VALUE[target.type] > forker || (undefended && target.type !== 'p')) targets++;
  }
  return targets >= 2;
}

/** Opening by move number, endgame once most of the pieces are gone. */
export function phaseOf(fen: string, ply: number): Phase {
  let pieces = 0;
  for (const ch of fen.split(' ')[0]) {
    const lower = ch.toLowerCase();
    if (lower === 'q') pieces += 9;
    else if (lower === 'r') pieces += 5;
    else if (lower === 'b' || lower === 'n') pieces += 3;
  }
  if (pieces <= 14) return 'endgame';
  return ply < 24 ? 'opening' : 'middlegame';
}

const PIECE_BY_VALUE: [number, string][] = [
  [9, 'a queen'],
  [5, 'a rook'],
  [3, 'a piece'],
  [2, 'two pawns'],
  [1, 'a pawn'],
];

/** "a rook", "a piece and a pawn"… for a net material gain in pawns. */
export function describeGain(pawns: number): string {
  if (pawns <= 0) return '';
  for (const [value, name] of PIECE_BY_VALUE) {
    if (pawns === value) return name;
    if (pawns > value && value >= 3) return `${name} and ${describeGain(pawns - value)}`.replace(/ and $/, '');
  }
  return `${pawns} pawns`;
}

const COUNT = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const listed = (types: [PieceSymbol, number][]) =>
  types.map(([type, n]) => `${COUNT[n]} ${PIECE_NAME[type]}${n > 1 ? 's' : ''}`).join(' and ');

/**
 * What a side came out ahead by between two positions, naming the pieces:
 * "a bishop", "a rook for a knight". Null when it didn't come out ahead.
 */
export function describeSwing(before: string, after: string, color: Color): string | null {
  const count = (fen: string, type: PieceSymbol) =>
    new Chess(fen).board().flat().reduce((n, p) => n + (p?.type === type ? (p.color === color ? 1 : -1) : 0), 0);
  const swings = (['q', 'r', 'b', 'n', 'p'] as const).map((type): [PieceSymbol, number] => [type, count(after, type) - count(before, type)]);
  if (swings.reduce((sum, [type, n]) => sum + n * VALUE[type], 0) <= 0) return null;
  const won = swings.filter(([, n]) => n > 0);
  const given = swings.filter(([, n]) => n < 0).map(([type, n]): [PieceSymbol, number] => [type, -n]);
  return given.length ? `${listed(won)} for ${listed(given)}` : listed(won);
}
