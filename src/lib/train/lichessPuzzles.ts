import type { Band } from '../coach/level';

// Fresh puzzles come from Lichess's open puzzle database (public domain),
// fetched one at a time and chosen by theme.

export type Puzzle = {
  id: string;
  fen: string;
  /** UCI moves: the solver's move first, then alternating replies. */
  solution: string[];
  lastMove?: { from: string; to: string };
  rating: number;
  themes: string[];
};

export const THEMES: { key: string; label: string }[] = [
  { key: 'mix', label: 'Mixed' },
  { key: 'hangingPiece', label: 'Hanging pieces' },
  { key: 'fork', label: 'Forks' },
  { key: 'pin', label: 'Pins' },
  { key: 'skewer', label: 'Skewers' },
  { key: 'discoveredAttack', label: 'Discovered attacks' },
  { key: 'mateIn1', label: 'Mate in 1' },
  { key: 'mateIn2', label: 'Mate in 2' },
  { key: 'backRankMate', label: 'Back-rank mates' },
  { key: 'endgame', label: 'Endgames' },
];

/** Lichess picks puzzles around 1500 by default; lower bands need easier ones. */
export function difficultyFor(band: Band | undefined) {
  if (band === 'under600') return 'easiest';
  if (band === '600-1000') return 'easier';
  if (band === '1800plus') return 'harder';
  return 'normal';
}

export async function fetchPuzzle(theme: string, difficulty: string): Promise<Puzzle> {
  const response = await fetch(
    `https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(theme)}&difficulty=${difficulty}`,
    { headers: { Accept: 'application/json' } },
  );
  if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
  const { puzzle } = await response.json();
  if (!puzzle?.fen || !Array.isArray(puzzle.solution) || puzzle.solution.length === 0) {
    throw new Error('Lichess sent a puzzle in a form this app does not understand');
  }
  const last: string | undefined = puzzle.lastMove;
  return {
    id: puzzle.id,
    fen: puzzle.fen,
    solution: puzzle.solution,
    lastMove: last ? { from: last.slice(0, 2), to: last.slice(2, 4) } : undefined,
    rating: puzzle.rating,
    themes: puzzle.themes ?? [],
  };
}
