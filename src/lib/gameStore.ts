import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ImportedGame, Source } from './import/types';

// Imported games live on the device. On web that is IndexedDB, which comfortably
// holds thousands of games; elsewhere a single AsyncStorage entry stands in
// until iPhone gets a proper database.

const DB_NAME = 'chess-coach';
const STORE = 'games';
const FALLBACK_KEY = 'games.v1';

const hasIndexedDb = typeof indexedDB !== 'undefined';

let dbPromise: Promise<IDBDatabase> | null = null;
function db() {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void) {
  const database = await db();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = database.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function fallbackAll(): Promise<ImportedGame[]> {
  const raw = await AsyncStorage.getItem(FALLBACK_KEY);
  return raw ? (JSON.parse(raw) as ImportedGame[]) : [];
}

const newestFirst = (games: ImportedGame[]) => games.sort((a, b) => b.playedAt - a.playedAt);

/** Adds games, replacing any already stored under the same id. */
export async function putGames(games: ImportedGame[]) {
  if (games.length === 0) return;
  if (hasIndexedDb) {
    await run('readwrite', (store) => {
      for (const game of games) store.put(game);
    });
    return;
  }
  const byId = new Map((await fallbackAll()).map((g) => [g.id, g]));
  for (const game of games) byId.set(game.id, game);
  await AsyncStorage.setItem(FALLBACK_KEY, JSON.stringify([...byId.values()]));
}

export async function getAllGames(): Promise<ImportedGame[]> {
  const games = hasIndexedDb
    ? ((await run<ImportedGame[]>('readonly', (store) => store.getAll())) ?? [])
    : await fallbackAll();
  return newestFirst(games);
}

export async function getGame(id: string): Promise<ImportedGame | undefined> {
  if (hasIndexedDb) return run<ImportedGame>('readonly', (store) => store.get(id));
  return (await fallbackAll()).find((g) => g.id === id);
}

export async function countGames(source: Source) {
  return (await getAllGames()).filter((g) => g.source === source).length;
}

export async function deleteGames(source: Source) {
  const doomed = (await getAllGames()).filter((g) => g.source === source);
  if (hasIndexedDb) {
    await run('readwrite', (store) => {
      for (const game of doomed) store.delete(game.id);
    });
    return;
  }
  const keep = (await fallbackAll()).filter((g) => g.source !== source);
  await AsyncStorage.setItem(FALLBACK_KEY, JSON.stringify(keep));
}
