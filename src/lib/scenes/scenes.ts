import { Chess, DEFAULT_POSITION, type Color, type PieceSymbol } from 'chess.js';
import type { AnalysedMove, GameAnalysis } from '../analysis/types';
import type { Task } from '../coach/plan';
import type { Leak, Profile } from '../coach/profile';
import type { Endgame } from '../endgames';
import { ENDGAMES } from '../endgames';
import type { ImportedGame } from '../import/types';
import type { Lesson } from '../lessons/lesson';
import { OPENINGS, type OpeningLine } from '../openings/library';

// The position that stands for a thing in the app: your own mistake for a
// lesson, the end of a line for an opening, the start of a drill. They are
// always real positions, so the picture tells you something.

export type Scene = {
  fen: string;
  orientation: Color;
  /** Squares the picture should include. */
  focus: string[];
  /** A move to point at. It is always the player's own mistake. */
  arrow?: { from: string; to: string };
  /** Every piece matters, so a square picture widens until they all fit. */
  all?: boolean;
  /** What the arrow is, in words. */
  caption?: string;
};

export const START: Scene = { fen: DEFAULT_POSITION, orientation: 'w', focus: [] };

const squares = (uci: string) => [uci.slice(0, 2), uci.slice(2, 4)];

/** The board just before a mistake, with the move that was played. */
export function mistakeScene(move: Pick<AnalysedMove, 'fenBefore' | 'uci' | 'san' | 'color'>, opponent: string): Scene {
  const [from, to] = squares(move.uci);
  return { fen: move.fenBefore, orientation: move.color, focus: [from, to], arrow: { from, to }, caption: `You played ${move.san} against ${opponent}` };
}

const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const WORTH: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Says it when the mistake put a piece where something cheaper could take it: "Your queen walked into a pawn". Null for any other mistake. */
export function walkedInto({ fen, arrow }: Scene): string | null {
  if (!arrow) return null;
  try {
    const chess = new Chess(fen);
    const { piece, captured } = chess.move({ ...arrow, promotion: 'q' });
    const takers = chess.moves({ verbose: true }).filter((m) => m.to === arrow.to && m.captured);
    if (!takers.length) return null;
    const taker = takers.reduce((a, b) => (WORTH[b.piece] < WORTH[a.piece] ? b : a)).piece;
    // A fair trade isn't walking into anything.
    return WORTH[taker] + (captured ? WORTH[captured] : 0) < WORTH[piece] ? `Your ${NAME[piece]} walked into a ${NAME[taker]}` : null;
  } catch {
    return null;
  }
}

/** A lesson's own picture: the mistake it was made from. */
export const lessonScene = (l: Pick<Lesson, 'fen' | 'played' | 'color' | 'opponent'>): Scene =>
  mistakeScene({ fenBefore: l.fen, uci: l.played.uci, san: l.played.san, color: l.color }, l.opponent);

const isSlip = (m: AnalysedMove) => m.cls === 'mistake' || m.cls === 'blunder';

/** The player's costliest mistake in a game, if it has one. */
export function worstMove(game: ImportedGame, analysis: GameAnalysis | undefined) {
  const slips = analysis?.moves.filter((m) => m.color === game.userColor && isSlip(m)) ?? [];
  return slips.length ? slips.reduce((a, b) => (b.loss > a.loss ? b : a)) : undefined;
}

/** A game as a picture: its costliest mistake, else how it ended up, else the start of a game not studied yet. */
export function gameScene(game: ImportedGame, analysis: GameAnalysis | undefined): Scene {
  const worst = worstMove(game, analysis);
  if (worst) return mistakeScene(worst, game.opponent);
  const last = analysis?.moves[analysis.moves.length - 1];
  return last ? { fen: last.fenBefore, orientation: game.userColor, focus: squares(last.uci) } : { ...START, orientation: game.userColor };
}

/** The costliest example of a habit. */
export function leakScene(leak: Leak | undefined, games: ImportedGame[], analyses: Map<string, GameAnalysis>): Scene | null {
  const example = leak?.examples.length ? leak.examples.reduce((a, b) => (b.loss > a.loss ? b : a)) : undefined;
  const move = example && analyses.get(example.gameId)?.moves[example.ply];
  if (!move) return null;
  return mistakeScene(move, games.find((g) => g.id === example.gameId)?.opponent ?? 'an opponent');
}

const lines = new Map<string, Scene>();
/** Where an opening line ends up, around the last moves of it. */
export function openingScene(line: OpeningLine): Scene {
  const known = lines.get(line.id);
  if (known) return known;
  const chess = new Chess();
  for (const san of line.moves.split(' ')) chess.move(san);
  const own = chess.history({ verbose: true }).filter((m) => m.color === line.side && m.piece !== 'k');
  const scene: Scene = { fen: chess.fen(), orientation: line.side, focus: own.slice(-2).map((m) => m.to) };
  lines.set(line.id, scene);
  return scene;
}

export const endgameScene = (e: Endgame): Scene => ({ fen: e.fen, orientation: e.fen.split(' ')[1] as Color, focus: [], all: true });

type Data = { games: ImportedGame[]; analyses: Map<string, GameAnalysis>; profile: Profile | null };

/** What a task in the study plan looks like on the board. Null when there's nothing true to show. */
export function taskScene(task: Task, { games, analyses, profile }: Data): Scene | null {
  const id = task.href.split('?')[0].split('/').pop();
  switch (task.category) {
    case 'tactics': {
      const key = task.href.split('leak=')[1];
      return leakScene(profile?.leaks.find((l) => l.key === key), games, analyses);
    }
    case 'strategy': {
      const game = games.find((g) => g.id === id);
      return game ? gameScene(game, analyses.get(game.id)) : null;
    }
    case 'endgames': {
      const drill = ENDGAMES.find((e) => e.id === id);
      return drill ? endgameScene(drill) : null;
    }
    case 'openings': {
      const line = OPENINGS.find((o) => o.id === id);
      return line ? openingScene(line) : null;
    }
    case 'play':
      return START;
  }
}
