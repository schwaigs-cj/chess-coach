import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { createEngine, strongEngineAvailable, type Engine } from '../engine';
import { getAllAnalyses, getAnalysis, getGame, putAnalysis } from '../gameStore';
import { analyseGame } from './analyseGame';
import { pickRecent } from './recent';
import type { Evaluate, GameAnalysis } from './types';

// Runs game analyses in the background while the app is open. Several engines
// work in parallel, one game each; results are saved as they finish, so closing
// the app only loses the games in flight.

export const ANALYSIS_DEPTH = 14;

/** Deep analysis needs Stockfish: a Web Worker on the web, a hidden WebView on iPhone. */
export const analysisAvailable = strongEngineAvailable;

export type QueueState = {
  /** Games waiting or in progress. */
  remaining: number;
  /** Games finished since the queue last went idle. */
  finished: number;
  /** Fraction done (0-1) for each game currently being analysed. */
  running: Record<string, number>;
  /** Bumps every time an analysis is saved, so screens know to reload. */
  version: number;
};

let state: QueueState = { remaining: 0, finished: 0, running: {}, version: 0 };
const listeners = new Set<() => void>();
const pending: string[] = [];
const waiters = new Map<string, ((analysis: GameAnalysis | null) => void)[]>();
let activeWorkers = 0;
let generation = 0;

function update(patch: Partial<QueueState>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

function workerCount() {
  // React Native doesn't report core counts; every supported iPhone has at least 6.
  const fallback = Platform.OS === 'web' ? 2 : 4;
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? fallback) : fallback;
  return Math.max(1, Math.min(6, cores - 2));
}

function evaluatorFor(engine: Engine): Evaluate {
  return async (fen) => {
    const result = await engine.evaluate(fen, { depth: ANALYSIS_DEPTH });
    const best = result.bestMove;
    return {
      cp: result.scoreCp,
      mate: result.mateIn,
      best: best ? best.from + best.to + (best.promotion ?? '') : undefined,
    };
  };
}

function settle(gameId: string, analysis: GameAnalysis | null) {
  for (const resolve of waiters.get(gameId) ?? []) resolve(analysis);
  waiters.delete(gameId);
}

async function work(myGeneration: number) {
  const engine = createEngine();
  const evaluate = evaluatorFor(engine);
  try {
    while (pending.length > 0 && myGeneration === generation) {
      const gameId = pending.shift()!;
      let analysis: GameAnalysis | null = (await getAnalysis(gameId)) ?? null;
      if (!analysis || analysis.depth < ANALYSIS_DEPTH) {
        const game = await getGame(gameId);
        analysis = game
          ? await analyseGame(game.pgn, evaluate, {
              gameId,
              depth: ANALYSIS_DEPTH,
              cancelled: () => myGeneration !== generation,
              onProgress: (done, total) => update({ running: { ...state.running, [gameId]: done / total } }),
            })
          : null;
        if (analysis) await putAnalysis(analysis);
      }
      settle(gameId, analysis);
      if (myGeneration !== generation) break;
      const running = { ...state.running };
      delete running[gameId];
      update({
        running,
        remaining: Math.max(0, state.remaining - 1),
        finished: state.finished + 1,
        version: state.version + 1,
      });
    }
  } finally {
    engine.dispose();
    activeWorkers--;
    if (activeWorkers === 0 && pending.length === 0 && myGeneration === generation) {
      update({ remaining: 0, finished: 0, running: {} });
    }
  }
}

function startWorkers() {
  const wanted = Math.min(workerCount(), pending.length);
  while (activeWorkers < wanted) {
    activeWorkers++;
    work(generation);
  }
}

/** Queues games for analysis. `front` jumps the line (used when a game is opened). */
export function enqueueAnalysis(gameIds: string[], front = false) {
  if (!analysisAvailable) return;
  const fresh = gameIds.filter((id) => !pending.includes(id) && !(id in state.running));
  if (front) {
    // Move anything already waiting to the front as well.
    for (const id of gameIds) {
      const index = pending.indexOf(id);
      if (index > 0) {
        pending.splice(index, 1);
        pending.unshift(id);
      }
    }
    pending.unshift(...fresh);
  } else pending.push(...fresh);
  if (fresh.length > 0) update({ remaining: state.remaining + fresh.length });
  startWorkers();
}

/** Analyses one game now and resolves with the result (from storage if already done). */
export async function analyseNow(gameId: string): Promise<GameAnalysis | null> {
  const existing = await getAnalysis(gameId);
  if (existing && existing.depth >= ANALYSIS_DEPTH) return existing;
  if (!analysisAvailable) return null;
  return new Promise((resolve) => {
    waiters.set(gameId, [...(waiters.get(gameId) ?? []), resolve]);
    enqueueAnalysis([gameId], true);
  });
}

/**
 * Queues stored games that haven't been analysed yet, newest first. With a
 * `limit`, only that many of the most recent ones. Returns how many were queued.
 */
export async function enqueueUnanalysed(games: readonly { id: string; playedAt: number }[], limit?: number) {
  const done = new Set((await getAllAnalyses()).filter((a) => a.depth >= ANALYSIS_DEPTH).map((a) => a.gameId));
  const todo = pickRecent(games, done, limit);
  enqueueAnalysis(todo);
  return todo.length;
}

/** Stops after the positions currently being evaluated; nothing saved is lost. */
export function cancelAnalysis() {
  generation++;
  for (const id of pending) settle(id, null);
  for (const id of Object.keys(state.running)) settle(id, null);
  pending.length = 0;
  update({ remaining: 0, finished: 0, running: {} });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAnalysisQueue() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
