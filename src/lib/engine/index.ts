import { Platform } from 'react-native';
import { SimpleEngine } from './simpleEngine';
import { StockfishEngine } from './stockfishEngine';
import type { Engine } from './types';

export type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

/** The only place that decides which engine the app uses. */
export function createEngine(): Engine {
  // Stockfish on web; the small built-in bot elsewhere until iPhone gets its own build.
  if (Platform.OS === 'web' && typeof Worker !== 'undefined') return new StockfishEngine();
  return new SimpleEngine();
}
