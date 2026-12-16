import { SimpleEngine } from './simpleEngine';
import type { Engine } from './types';

export type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

/** The only place that decides which engine the app uses. */
export function createEngine(): Engine {
  return new SimpleEngine();
}
