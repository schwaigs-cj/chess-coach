import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { applyUci, materialWonBy, VALUE } from '../analysis/tactics';
import { describeMove, PIECE_NAME } from '../lessons/lesson';

// What a puzzle says after each try. Like the review coach and the lessons,
// every sentence is a fact the app can check on the board: what a move takes,
// whether it checks, mates or forks, what the whole line wins, and whether a
// wrong move leaves a piece to be taken for free. Where none of those apply,
// the text says so plainly instead of guessing at a reason.

/** Material for one side in pawns, kings left out. */
function material(fen: string, color: Color) {
  let total = 0;
  for (const row of new Chess(fen).board())
    for (const sq of row) if (sq && sq.color === color && sq.type !== 'k') total += VALUE[sq.type];
  return total;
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

/**
 * The result of a solved line: each of the solver's moves in one sentence,
 * then what the whole line achieved (checkmate, or the material it nets).
 */
export function explainSolution(fen: string, line: string[]): string {
  const solver = fen.split(' ')[1] as Color;
  const chess = new Chess(fen);
  const sentences: string[] = [];
  for (let i = 0; i < line.length; i++) {
    const before = chess.fen();
    const mine = chess.turn() === solver;
    // The solver's moves are the lesson; the replies just connect them.
    if (mine) sentences.push(describeMove(before, line[i], true));
    const played = applyUci(before, line[i]);
    if (!played) break;
    chess.load(played.chess.fen());
  }
  if (chess.isCheckmate()) return sentences.join(' ');
  const opponent: Color = solver === 'w' ? 'b' : 'w';
  const net =
    material(chess.fen(), solver) - material(fen, solver) - (material(chess.fen(), opponent) - material(fen, opponent));
  // One capture already says what it takes; a longer line gets the total.
  if (net > 0 && line.length > 1) sentences.push(`Overall the line wins ${describeGain(net)}.`);
  return sentences.join(' ');
}

/**
 * Why a wrong try fails, when a one-move check can show it: the moved piece,
 * or something it left behind, can be taken for free. Otherwise a plain note
 * that something stronger exists.
 */
export function explainWrong(fen: string, uci: string): string {
  const played = applyUci(fen, uci);
  if (!played) return '';
  const { chess, move } = played;
  if (chess.isStalemate()) return `${move.san} is stalemate, so the game ends in a draw.`;
  let worst: { san: string; won: number; piece: PieceSymbol; square: string } | null = null;
  for (const reply of chess.moves({ verbose: true })) {
    if (!reply.captured) continue;
    const won = materialWonBy(chess.fen(), reply.from + reply.to + (reply.promotion ?? ''));
    if (won >= 2 && (!worst || won > worst.won))
      worst = { san: reply.san, won, piece: reply.captured, square: reply.to };
  }
  if (worst)
    return `After ${move.san}, ${worst.san} takes your ${PIECE_NAME[worst.piece]} on ${worst.square} for free.`;
  return `${move.san} isn't the move this position calls for. Look for checks, captures and threats first.`;
}

/** A first hint that points without giving the move away: which piece to use. */
export function hintFor(fen: string, uci: string): string {
  const played = applyUci(fen, uci);
  if (!played) return '';
  const { move } = played;
  const kind = move.captured ? 'capture' : played.chess.inCheck() ? 'check' : 'move';
  return `Hint: look for a ${kind} with your ${PIECE_NAME[move.piece]} on ${move.from}.`;
}
