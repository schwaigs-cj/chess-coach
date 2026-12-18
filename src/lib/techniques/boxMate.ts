// The "box" method for the basic mates (king and rook, king and queen, two
// rooks), worked out move by move from any position, so the app can show the
// technique rather than one memorised line.
//
// The box is every square the lone king can reach without crossing a line the
// rook or queen controls. Each move the coach either shrinks the box, brings
// its own king closer, makes a waiting move, or gives mate, and says which.
//
// This has its own tiny move generator: the positions only ever hold two kings
// and one or two heavy pieces, so it is far quicker than a full chess library,
// which matters because every move comes from a short search.

import { Chess } from 'chess.js';

export type HeavyPiece = 'r' | 'q';
export type Side = 'w' | 'b';

/** Squares are 0..63: file + 8 * rank, so a1 = 0 and h8 = 63. */
export type BoxPosition = {
  /** The side with the rook or queen. */
  attacker: Side;
  /** Whose move it is: the attacker's or the lone king's. */
  toMove: 'attacker' | 'defender';
  ak: number;
  dk: number;
  pieces: { type: HeavyPiece; sq: number }[];
};

export type StepKind = 'mate' | 'shrink' | 'check' | 'king' | 'wait' | 'escape';

export type CoachMove = {
  from: number;
  to: number;
  kind: StepKind;
  /** Box size before and after the move. */
  boxBefore: number;
  boxAfter: number;
};

const fileOf = (sq: number) => sq & 7;
const rankOf = (sq: number) => sq >> 3;
export const squareName = (sq: number) => 'abcdefgh'[fileOf(sq)] + String(rankOf(sq) + 1);
export const squareIndex = (name: string) => name.charCodeAt(0) - 97 + 8 * (Number(name[1]) - 1);
export const kingDistance = (a: number, b: number) =>
  Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
const manhattan = (a: number, b: number) => Math.abs(fileOf(a) - fileOf(b)) + Math.abs(rankOf(a) - rankOf(b));

const KING_STEPS = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const QUEEN_DIRS = KING_STEPS;

function step(sq: number, df: number, dr: number) {
  const f = fileOf(sq) + df;
  const r = rankOf(sq) + dr;
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : f + 8 * r;
}

function kingTargets(sq: number) {
  const out: number[] = [];
  for (const [df, dr] of KING_STEPS) {
    const t = step(sq, df, dr);
    if (t >= 0) out.push(t);
  }
  return out;
}

const dirsOf = (type: HeavyPiece) => (type === 'r' ? ROOK_DIRS : QUEEN_DIRS);

/**
 * Squares the heavy pieces control, as a 64-long mask. The lone king does not
 * block (it can't hide behind itself), the attacker's king and pieces do.
 * `skip` leaves out one piece, for when the lone king takes it.
 */
function pieceAttacks(pos: BoxPosition, skip = -1) {
  const mask = new Uint8Array(64);
  const blocked = new Uint8Array(64);
  blocked[pos.ak] = 1;
  pos.pieces.forEach((p, i) => i !== skip && (blocked[p.sq] = 1));
  pos.pieces.forEach((p, i) => {
    if (i === skip) return;
    for (const [df, dr] of dirsOf(p.type)) {
      let t = step(p.sq, df, dr);
      while (t >= 0) {
        mask[t] = 1;
        if (blocked[t]) break;
        t = step(t, df, dr);
      }
    }
  });
  return mask;
}

/** The lone king's legal moves. A capture is only legal if the piece is unguarded. */
export function defenderMoves(pos: BoxPosition): number[] {
  const out: number[] = [];
  for (const t of kingTargets(pos.dk)) {
    if (kingDistance(t, pos.ak) <= 1) continue;
    const taken = pos.pieces.findIndex((p) => p.sq === t);
    const attacked = pieceAttacks(pos, taken);
    if (!attacked[t]) out.push(t);
  }
  return out;
}

export const inCheck = (pos: BoxPosition) => pieceAttacks(pos)[pos.dk] === 1;

/** The attacker's moves, as [piece index or -1 for the king, target]. */
export function attackerMoves(pos: BoxPosition): [number, number][] {
  const out: [number, number][] = [];
  const occupied = new Uint8Array(64);
  occupied[pos.ak] = 1;
  occupied[pos.dk] = 1;
  pos.pieces.forEach((p) => (occupied[p.sq] = 1));
  for (const t of kingTargets(pos.ak)) if (!occupied[t] && kingDistance(t, pos.dk) > 1) out.push([-1, t]);
  pos.pieces.forEach((p, i) => {
    for (const [df, dr] of dirsOf(p.type)) {
      let t = step(p.sq, df, dr);
      while (t >= 0 && !occupied[t]) {
        out.push([i, t]);
        t = step(t, df, dr);
      }
    }
  });
  return out;
}

function playAttacker(pos: BoxPosition, [piece, to]: [number, number]): BoxPosition {
  return piece < 0
    ? { ...pos, ak: to, toMove: 'defender' }
    : { ...pos, pieces: pos.pieces.map((p, i) => (i === piece ? { ...p, sq: to } : p)), toMove: 'defender' };
}

function playDefender(pos: BoxPosition, to: number): BoxPosition {
  return { ...pos, dk: to, pieces: pos.pieces.filter((p) => p.sq !== to), toMove: 'attacker' };
}

/**
 * The box: every square the lone king could walk to, one step at a time,
 * without stepping onto a square the rook or queen controls or next to our
 * king. When the king is in check, the box starts from wherever it can step.
 */
export function boxOf(pos: BoxPosition): number[] {
  return flood(pos, true);
}

/**
 * The search's own measure: only the pieces' lines, starting from the king's
 * square. It steers better than the drawn box, which also counts our king.
 */
const lineBox = (pos: BoxPosition) => flood(pos, false);

function flood(pos: BoxPosition, drawn: boolean): number[] {
  const attacked = pieceAttacks(pos);
  const seen = new Uint8Array(64);
  if (drawn) for (const t of kingTargets(pos.ak)) seen[t] = 1;
  pos.pieces.forEach((p) => (seen[p.sq] = 1));
  seen[pos.ak] = 1;
  const region: number[] = [];
  const seeds = drawn && attacked[pos.dk] ? defenderMoves(pos) : [pos.dk];
  for (const s of seeds) {
    if (attacked[s] && s !== pos.dk) continue; // A capture square: the piece is hanging, not a box square.
    seen[s] = 1;
    region.push(s);
  }
  for (let i = 0; i < region.length; i++) {
    for (const t of kingTargets(region[i])) {
      if (seen[t] || attacked[t]) continue;
      seen[t] = 1;
      region.push(t);
    }
  }
  return region;
}

// ── Search ──────────────────────────────────────────────────────────────────

const MATE = 1_000_000;
const LOST = 1_000_000;

/** How the search weighs a quiet position. Lower is better for the attacker. */
type Weights = { box: number; kings: number; edge: number };
const WEIGHTS: Record<string, Weights> = {
  r: { box: 3, kings: 2, edge: 1 },
  q: { box: 3, kings: 2, edge: 1 },
  rr: { box: 2, kings: 1, edge: 8 },
};

const weightsFor = (pos: BoxPosition) =>
  pos.pieces.length >= 2 ? WEIGHTS.rr : WEIGHTS[pos.pieces[0]?.type ?? 'r'];

/** Distance of the lone king from the nearest edge, 0 on the edge. */
const edgeDistance = (sq: number) => Math.min(fileOf(sq), 7 - fileOf(sq), rankOf(sq), 7 - rankOf(sq));

/** Scores a position with the lone king to move. */
function leaf(pos: BoxPosition, ply: number): number {
  const replies = defenderMoves(pos);
  if (replies.length === 0) return inCheck(pos) ? -MATE + ply : LOST; // Mate, or stalemate.
  if (replies.some((t) => pos.pieces.some((p) => p.sq === t))) return LOST - ply; // A piece hangs.
  const w = weightsFor(pos);
  return lineBox(pos).length * w.box + manhattan(pos.ak, pos.dk) * w.kings + edgeDistance(pos.dk) * w.edge;
}

/** Attacker to move: the best score it can force within `depth` more of its own moves. */
function search(pos: BoxPosition, depth: number, ply: number): number {
  let best = Infinity;
  for (const m of attackerMoves(pos)) {
    const next = playAttacker(pos, m);
    let score = leaf(next, ply + 1);
    if (depth > 1 && Math.abs(score) < MATE / 2) {
      score = -Infinity;
      for (const r of defenderMoves(next)) {
        const after = playDefender(next, r);
        if (after.pieces.length < next.pieces.length) {
          score = LOST;
          break;
        }
        score = Math.max(score, search(after, depth - 1, ply + 2));
      }
    }
    if (score < best) best = score;
  }
  return best;
}

export const keyOf = (pos: BoxPosition) => `${pos.ak}|${pos.dk}|${pos.pieces.map((p) => p.type + p.sq).join(',')}|${pos.toMove}`;

/**
 * The coach's move from this position (attacker to move), and what kind of
 * step it is. `seen` holds positions already reached, so it never goes round
 * in circles.
 */
export function coachMove(pos: BoxPosition, seen: Set<string> = new Set(), depth = 2): CoachMove | null {
  const moves = attackerMoves(pos);
  if (moves.length === 0) return null;
  const before = boxOf(pos).length;
  let best: { m: [number, number]; score: number } | null = null;
  for (const m of moves) {
    const next = playAttacker(pos, m);
    let score = leaf(next, 1);
    if (score > -MATE / 2) {
      // Two more moves of ours, answered by the king's best replies.
      let worst = -Infinity;
      for (const r of defenderMoves(next)) {
        const after = playDefender(next, r);
        const s = after.pieces.length < next.pieces.length ? LOST : depth > 1 ? search(after, depth - 1, 2) : leaf(after, 2);
        if (s > worst) worst = s;
        if (worst >= LOST) break;
      }
      if (worst > -Infinity) score = worst;
      if (seen.has(keyOf(next))) score += 50; // Don't repeat a position.
      // A human never lets the box grow again: that reads as going backwards.
      const grown = boxOf(next).length - before;
      if (m[0] >= 0 && grown > 0) score += 2 * grown;
    }
    if (!best || score < best.score) best = { m, score };
  }
  if (!best) return null;
  const [piece, to] = best.m;
  const from = piece < 0 ? pos.ak : pos.pieces[piece].sq;
  const next = playAttacker(pos, best.m);
  const after = boxOf(next).length;
  const replies = defenderMoves(next);
  const check = inCheck(next);
  let kind: StepKind;
  if (replies.length === 0 && check) kind = 'mate';
  else if (piece < 0) kind = 'king';
  else if (kingDistance(from, pos.dk) <= 1 && !guarded(pos, piece)) kind = 'escape';
  else if (after < before) kind = check ? 'check' : 'shrink';
  else kind = 'wait';
  return { from, to, kind, boxBefore: before, boxAfter: after };
}

/** Whether a piece is protected by the king or another piece. */
function guarded(pos: BoxPosition, piece: number) {
  const sq = pos.pieces[piece].sq;
  if (kingDistance(pos.ak, sq) <= 1) return true;
  const others = { ...pos, pieces: pos.pieces.filter((_, i) => i !== piece) };
  return pieceAttacks(others)[sq] === 1;
}

export function applyCoachMove(pos: BoxPosition, move: CoachMove): BoxPosition {
  const piece = pos.pieces.findIndex((p) => p.sq === move.from);
  return playAttacker(pos, [piece, move.to]);
}

// ── FEN ─────────────────────────────────────────────────────────────────────

/** Reads a FEN with just two kings and rooks or a queen for one side, or null. */
export function fromFen(fen: string): BoxPosition | null {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  const kings: Partial<Record<Side, number>> = {};
  const pieces: { type: HeavyPiece; sq: number; color: Side }[] = [];
  for (const row of chess.board())
    for (const p of row) {
      if (!p) continue;
      if (p.type === 'k') kings[p.color] = squareIndex(p.square);
      else if (p.type === 'r' || p.type === 'q') pieces.push({ type: p.type, sq: squareIndex(p.square), color: p.color });
      else return null;
    }
  if (kings.w === undefined || kings.b === undefined || pieces.length === 0 || pieces.length > 2) return null;
  const attacker = pieces[0].color;
  if (pieces.some((p) => p.color !== attacker)) return null;
  if (pieces.length === 2 && pieces.some((p) => p.type !== 'r')) return null;
  const defender: Side = attacker === 'w' ? 'b' : 'w';
  return {
    attacker,
    toMove: chess.turn() === attacker ? 'attacker' : 'defender',
    ak: kings[attacker]!,
    dk: kings[defender]!,
    pieces: pieces.map(({ type, sq }) => ({ type, sq })),
  };
}

export function toFen(pos: BoxPosition): string {
  const board: string[] = Array(64).fill('');
  const up = (c: string) => (pos.attacker === 'w' ? c.toUpperCase() : c);
  const down = (c: string) => (pos.attacker === 'w' ? c : c.toUpperCase());
  board[pos.ak] = up('k');
  board[pos.dk] = down('k');
  for (const p of pos.pieces) board[p.sq] = up(p.type);
  const rows: string[] = [];
  for (let r = 7; r >= 0; r--) {
    let row = '';
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const c = board[f + 8 * r];
      if (!c) empty++;
      else {
        if (empty) row += empty;
        empty = 0;
        row += c;
      }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const defender = pos.attacker === 'w' ? 'b' : 'w';
  return `${rows.join('/')} ${pos.toMove === 'attacker' ? pos.attacker : defender} - - 0 1`;
}

/**
 * A fresh, legal starting position for a technique, with the lone king
 * somewhere in the middle so there is a real box to shrink.
 */
export function randomStart(pieces: HeavyPiece[], attacker: Side = 'w', rand: () => number = Math.random): BoxPosition {
  const pick = () => Math.floor(rand() * 64);
  for (;;) {
    const dk = pick();
    if (edgeDistance(dk) < 2) continue;
    const ak = pick();
    if (kingDistance(ak, dk) < 2) continue;
    const used = new Set([ak, dk]);
    const placed: { type: HeavyPiece; sq: number }[] = [];
    for (const type of pieces) {
      let sq = pick();
      while (used.has(sq)) sq = pick();
      used.add(sq);
      placed.push({ type, sq });
    }
    const pos: BoxPosition = { attacker, toMove: 'attacker', ak, dk, pieces: placed };
    // The lone king can't already be in check with the attacker to move, and
    // nothing should be hanging or the lesson starts with a rescue.
    if (inCheck(pos)) continue;
    if (placed.some((p) => kingDistance(p.sq, dk) <= 1)) continue;
    if (boxOf(pos).length < 12) continue;
    return pos;
  }
}

/** Long algebraic for a coach move, e.g. "a1a5". */
export const uciOf = (m: { from: number; to: number }) => squareName(m.from) + squareName(m.to);
