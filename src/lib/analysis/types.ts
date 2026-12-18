import type { Color } from 'chess.js';

export type MoveClass = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

/** Why a mistake or blunder was bad, as far as the app can tell. */
export type Motif =
  | 'allowed-mate'
  | 'missed-mate'
  | 'hung-piece'
  | 'missed-capture'
  | 'allowed-fork'
  | 'missed-fork'
  | 'tactic'
  | 'positional';

export type Phase = 'opening' | 'middlegame' | 'endgame';

/** Engine verdict on one position, from White's point of view. */
export type PositionEval = {
  /** Centipawns; ±10000 stands for a forced mate or a finished game. */
  cp: number;
  /** Moves to mate, positive when White mates. */
  mate?: number;
  /** Engine's best move in UCI form (e2e4), absent when the game is over. */
  best?: string;
};

export type AnalysedMove = {
  /** 0-based index of this move in the game. */
  ply: number;
  color: Color;
  san: string;
  uci: string;
  fenBefore: string;
  /** Winning chances (0-100) for the player who moved, before and after. */
  winBefore: number;
  winAfter: number;
  /** Winning chances given away by this move (never negative). */
  loss: number;
  cls: MoveClass;
  phase: Phase;
  motif?: Motif;
  bestUci?: string;
  bestSan?: string;
  /** The reply that punishes this move. */
  punishSan?: string;
  /** Time left after the move and time spent on it, when the game has clock data. */
  clockMs?: number;
  spentMs?: number;
};

export type SideCounts = Record<MoveClass, number>;

export type GameAnalysis = {
  gameId: string;
  depth: number;
  analysedAt: number;
  /** One entry per position: before move 1, after move 1, … after the last move. */
  evals: PositionEval[];
  moves: AnalysedMove[];
  accuracy: { w: number; b: number };
  counts: { w: SideCounts; b: SideCounts };
  /** Starting time per side in ms, when the game was timed. */
  baseMs?: number;
};

/** Anything that can score a position. Lets the analysis run on any engine. */
export type Evaluate = (fen: string) => Promise<PositionEval>;
