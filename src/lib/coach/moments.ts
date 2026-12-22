import type { Color } from 'chess.js';
import { labelMoves, type MoveLabel } from '../analysis/labels';
import type { AnalysedMove, GameAnalysis } from '../analysis/types';
import type { ImportedGame } from '../import/types';
import { buildLesson, type Lesson } from '../lessons/lesson';
import { sayMove } from './plain';

// Which moments of a game the review stops at.

/** More than this in one sitting stops being a lesson. */
export const MAX_MOMENTS = 5;

/** The player's costliest mistakes, at most five, in the order they happened. */
export function pickMoments(game: ImportedGame, analysis: GameAnalysis, max = MAX_MOMENTS): Lesson[] {
  return analysis.moves
    .map((move) => buildLesson(game, analysis, move))
    .filter((l): l is Lesson => l !== null)
    .sort((a, b) => b.winBefore - b.winAfter - (a.winBefore - a.winAfter))
    .slice(0, max)
    .sort((a, b) => a.ply - b.ply);
}

/** Whether the player made any move graded a mistake or a blunder. */
export const hadMistakes = (analysis: GameAnalysis, color: Color) =>
  analysis.moves.some((m) => m.color === color && (m.cls === 'mistake' || m.cls === 'blunder'));

export type Highlight = { move: AnalysedMove; label: MoveLabel; text: string };

const SHINE: MoveLabel[] = ['brilliant', 'great', 'best'];

/** The player's best moves the coach can say something true about, best first. */
export function pickHighlights(analysis: GameAnalysis, color: Color, max = 3): Highlight[] {
  const labels = labelMoves(analysis);
  return analysis.moves
    .map((move, i) => ({ move, label: labels[i] }))
    .filter(({ move, label }) => move.color === color && SHINE.includes(label))
    .sort((a, b) => SHINE.indexOf(a.label) - SHINE.indexOf(b.label) || b.move.ply - a.move.ply)
    .map(({ move, label }) => ({ move, label, text: sayMove(move.fenBefore, move.uci) }))
    .filter((h): h is Highlight => h.text !== null)
    .slice(0, max)
    .sort((a, b) => a.move.ply - b.move.ply);
}
