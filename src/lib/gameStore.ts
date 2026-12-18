import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameAnalysis } from './analysis/types';
import type { ImportedGame, Source } from './import/types';

// Imported games and their analyses live on the device. On web that is
// IndexedDB, which comfortably holds thousands of games; elsewhere AsyncStorage
// entries stand in (see the fallback below).

const DB_NAME = 'chess-coach';
const GAMES = 'games';
const ANALYSES = 'analyses';
type StoreName = typeof GAMES | typeof ANALYSES;

const hasIndexedDb = typeof indexedDB !== 'undefined';

let dbPromise: Promise<IDBDatabase> | null = null;
function db() {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(GAMES)) database.createObjectStore(GAMES, { keyPath: 'id' });
      if (!database.objectStoreNames.contains(ANALYSES))
        database.createObjectStore(ANALYSES, { keyPath: 'gameId' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function run<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
) {
  const database = await db();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = database.transaction(name, mode);
    const request = work(tx.objectStore(name));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// AsyncStorage fallback (iPhone): each store is one JSON array, parsed once
// and kept in memory. Writes run one at a time per store, because several
// analysis engines save results in parallel and a read-modify-write that
// overlapped another would silently drop a game.
const fallbackKey = (name: StoreName) => `${name}.v1`;
const fallbackCache = new Map<StoreName, Promise<unknown[]>>();
const fallbackLocks = new Map<StoreName, Promise<unknown>>();

function fallbackRows(name: StoreName): Promise<unknown[]> {
  let rows = fallbackCache.get(name);
  if (!rows) {
    rows = AsyncStorage.getItem(fallbackKey(name)).then((raw) => (raw ? (JSON.parse(raw) as unknown[]) : []));
    // Don't cache a failed read; try again next time.
    rows.catch(() => fallbackCache.delete(name));
    fallbackCache.set(name, rows);
  }
  return rows;
}

/** A copy, so callers can sort or filter it freely. */
async function fallbackAll<T>(name: StoreName): Promise<T[]> {
  return [...(await fallbackRows(name))] as T[];
}

function fallbackUpdate<T>(name: StoreName, change: (rows: T[]) => T[]) {
  const job = (fallbackLocks.get(name) ?? Promise.resolve()).then(async () => {
    const next = change(await fallbackAll<T>(name));
    await AsyncStorage.setItem(fallbackKey(name), JSON.stringify(next));
    fallbackCache.set(name, Promise.resolve(next));
  });
  fallbackLocks.set(name, job.catch(() => {}));
  return job;
}

async function all<T>(name: StoreName): Promise<T[]> {
  return hasIndexedDb ? ((await run<T[]>(name, 'readonly', (s) => s.getAll())) ?? []) : fallbackAll<T>(name);
}

async function one<T>(name: StoreName, key: string, keyOf: (row: T) => string) {
  if (hasIndexedDb) return run<T>(name, 'readonly', (s) => s.get(key));
  return (await fallbackAll<T>(name)).find((row) => keyOf(row) === key);
}

async function putAll<T>(name: StoreName, rows: T[], keyOf: (row: T) => string) {
  if (rows.length === 0) return;
  if (hasIndexedDb) {
    await run(name, 'readwrite', (s) => {
      for (const row of rows) s.put(row);
    });
    return;
  }
  await fallbackUpdate<T>(name, (existing) => {
    const byKey = new Map(existing.map((row) => [keyOf(row), row]));
    for (const row of rows) byKey.set(keyOf(row), row);
    return [...byKey.values()];
  });
}

async function removeKeys<T>(name: StoreName, keys: string[], keyOf: (row: T) => string) {
  if (keys.length === 0) return;
  if (hasIndexedDb) {
    await run(name, 'readwrite', (s) => {
      for (const key of keys) s.delete(key);
    });
    return;
  }
  const doomed = new Set(keys);
  await fallbackUpdate<T>(name, (existing) => existing.filter((row) => !doomed.has(keyOf(row))));
}

const gameKey = (g: ImportedGame) => g.id;
const analysisKey = (a: GameAnalysis) => a.gameId;

// ── Games ───────────────────────────────────────────────────────────────────

/** Adds games, replacing any already stored under the same id. */
export const putGames = (games: ImportedGame[]) => putAll(GAMES, games, gameKey);

export async function getAllGames(): Promise<ImportedGame[]> {
  return (await all<ImportedGame>(GAMES)).sort((a, b) => b.playedAt - a.playedAt);
}

export const getGame = (id: string) => one<ImportedGame>(GAMES, id, gameKey);

export async function countGames(source: Source) {
  return (await getAllGames()).filter((g) => g.source === source).length;
}

/** Removes one site's games along with their analyses. */
export async function deleteGames(source: Source) {
  const ids = (await getAllGames()).filter((g) => g.source === source).map(gameKey);
  await removeKeys<ImportedGame>(GAMES, ids, gameKey);
  await removeKeys<GameAnalysis>(ANALYSES, ids, analysisKey);
}

// ── Analyses ────────────────────────────────────────────────────────────────

export const putAnalysis = (analysis: GameAnalysis) => putAll(ANALYSES, [analysis], analysisKey);
export const getAnalysis = (gameId: string) => one<GameAnalysis>(ANALYSES, gameId, analysisKey);
export const getAllAnalyses = () => all<GameAnalysis>(ANALYSES);

/** Wipes everything stored on this device by this module. */
export async function clearAllGameData() {
  if (hasIndexedDb) {
    await run(GAMES, 'readwrite', (s) => s.clear());
    await run(ANALYSES, 'readwrite', (s) => s.clear());
    return;
  }
  await Promise.all([fallbackUpdate(GAMES, () => []), fallbackUpdate(ANALYSES, () => [])]);
  await AsyncStorage.multiRemove([fallbackKey(GAMES), fallbackKey(ANALYSES)]);
}
