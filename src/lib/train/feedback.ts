import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { applyUci, describeGain, materialWonBy, PIECE_NAME, VALUE } from '../analysis/tactics';
import { sayMove } from '../coach/plain';

// What a puzzle says after each try, in the review coach's words: one idea,
// pieces by name. Every sentence is a fact the app can check on the board:
// what a move takes, whether it checks, mates or forks, what the whole line
// wins, and whether a wrong move leaves a piece to be taken for free. Where
// none of those apply, the text says so plainly instead of guessing.

/** Material for one side in pawns, kings left out. */
function material(fen: string, color: Color) {
  let total = 0;
  for (const row of new Chess(fen).board())
    for (const sq of row) if (sq && sq.color === color && sq.type !== 'k') total += VALUE[sq.type];
  return total;
}

/** A right move partway through a longer puzzle. */
export function explainStep(fen: string, uci: string): string {
  return sayMove(fen, uci) ?? 'That’s the one. Now find the next move.';
}

/**
 * The result of a solved line: what the first move does, then what the whole
 * line achieved (checkmate, or the material it nets).
 */
export function explainSolution(fen: string, line: string[]): string {
  const solver = fen.split(' ')[1] as Color;
  const chess = new Chess(fen);
  for (const uci of line) {
    const played = applyUci(chess.fen(), uci);
    if (!played) break;
    chess.load(played.chess.fen());
  }
  const first = line.length > 0 ? sayMove(fen, line[0]) : null;
  if (line.length === 1) return first ?? 'This is the strongest move here.';
  const opponent: Color = solver === 'w' ? 'b' : 'w';
  const net =
    material(chess.fen(), solver) - material(fen, solver) - (material(chess.fen(), opponent) - material(fen, opponent));
  const end = chess.isCheckmate() ? 'It ends in checkmate.' : net > 0 ? `In the end you win ${describeGain(net)}.` : null;
  return [first, end].filter(Boolean).join(' ') || 'This is the strongest move here.';
}

/**
 * Why a wrong try fails, when a one-move check can show it: the moved piece,
 * or something it left behind, can be taken for free. Otherwise a plain note
 * that something stronger exists.
 */
export function explainWrong(fen: string, uci: string): string {
  const played = applyUci(fen, uci);
  if (!played) return '';
  const { chess } = played;
  if (chess.isStalemate()) return 'That leaves them with no legal move, so the game is a draw.';
  let worst: { won: number; by: PieceSymbol; piece: PieceSymbol } | null = null;
  for (const reply of chess.moves({ verbose: true })) {
    if (!reply.captured) continue;
    const won = materialWonBy(chess.fen(), reply.from + reply.to + (reply.promotion ?? ''));
    if (won >= 2 && (!worst || won > worst.won)) worst = { won, by: reply.piece, piece: reply.captured };
  }
  if (worst) return `After that, their ${PIECE_NAME[worst.by]} can take your ${PIECE_NAME[worst.piece]}.`;
  return 'There’s a stronger move here. Look at every check and capture first.';
}

/** A first hint that points without giving the move away: which piece to use. */
export function hintFor(fen: string, uci: string): string {
  const played = applyUci(fen, uci);
  if (!played) return '';
  const { move } = played;
  const kind = move.captured ? 'capture' : played.chess.inCheck() ? 'check' : 'move';
  return `Look for a ${kind} with your ${PIECE_NAME[move.piece]}. It’s lit up on the board.`;
}
