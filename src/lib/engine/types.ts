/**
 * The one seam between the app and whatever chess engine is behind it.
 * Today: a small built-in bot. Later: Stockfish on-device (WebAssembly) or on
 * a server. Screens must only talk to this interface so that swap is local.
 */
export type EngineMove = { from: string; to: string; promotion?: string };

export type Evaluation = {
  /** Centipawns from White's point of view. */
  scoreCp: number;
  /** Moves to mate (positive = White mates), when a forced mate is seen. */
  mateIn?: number;
  bestMove?: EngineMove;
};

export type EngineOptions = {
  /** Target playing strength, for bots that can be weakened. */
  elo?: number;
  depth?: number;
};

export interface Engine {
  readonly name: string;
  bestMove(fen: string, options?: EngineOptions): Promise<EngineMove | null>;
  evaluate(fen: string, options?: EngineOptions): Promise<Evaluation>;
  dispose(): void;
}
