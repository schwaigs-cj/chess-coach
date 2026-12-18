import { stockfishAvailable } from './channel';
import { SimpleEngine } from './simpleEngine';
import { StockfishEngine } from './stockfishEngine';
import type { Engine } from './types';

export type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

/**
 * Whether full-strength analysis is available: Stockfish in a Web Worker on
 * the web, or in a hidden WebView on iPhone (see channel.native.ts).
 */
export const strongEngineAvailable = stockfishAvailable;

/** The only place that decides which engine the app uses. */
export function createEngine(): Engine {
  if (stockfishAvailable) return new StockfishEngine();
  return new SimpleEngine();
}
