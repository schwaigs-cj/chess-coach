import { backUpGames } from '../sync';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { countGames, deleteGames, getAllGames, putGames } from '../gameStore';
import { fetchChessComGames, fetchChessComRatings } from './chesscom';
import { fetchLichessGames, fetchLichessRatings } from './lichess';
import type { LinkedAccount, Progress, Source } from './types';

export * from './types';

const KEY = 'accounts.v1';

type Accounts = Partial<Record<Source, LinkedAccount>>;

export async function loadAccounts(): Promise<Accounts> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Accounts) : {};
  } catch {
    return {};
  }
}

async function saveAccounts(accounts: Accounts) {
  await AsyncStorage.setItem(KEY, JSON.stringify(accounts));
}

/**
 * Each sync looks this far behind the last one. The sites can take hours to
 * list a finished game, so asking only for games since the last check would
 * miss those for good.
 */
const OVERLAP_MS = 2 * 24 * 60 * 60_000;

// One sync at a time, so an automatic one and a tap on the button don't overlap.
let lastSync: Promise<unknown> = Promise.resolve();

/**
 * Links an account (or refreshes one already linked): fetches current ratings
 * and every game played since the last sync, and stores them on the device.
 * Returns the updated account and how many new games arrived, or null if the
 * account was unlinked in the meantime.
 */
export function syncAccount(source: Source, username: string, onProgress: Progress) {
  const sync = lastSync.then(() => runSync(source, username, onProgress));
  lastSync = sync.catch(() => {});
  return sync;
}

const isUser = (account: LinkedAccount | undefined, username: string) =>
  account?.username.toLowerCase() === username.trim().toLowerCase();

async function runSync(source: Source, username: string, onProgress: Progress) {
  const existing = (await loadAccounts())[source];
  // Switching to a different username starts that site over.
  const sameUser = isUser(existing, username);
  if (existing && !sameUser) await deleteGames(source);
  const since = existing && sameUser ? existing.lastSyncedAt - OVERLAP_MS : undefined;
  const startedAt = Date.now();

  onProgress('Checking account…');
  const ratings =
    source === 'chesscom' ? await fetchChessComRatings(username) : await fetchLichessRatings(username);
  const fetched =
    source === 'chesscom'
      ? await fetchChessComGames(username, since, onProgress)
      : await fetchLichessGames(username, since, onProgress);

  // Unlinked, or everything deleted, while the games were on their way: keep it that way.
  if (sameUser && !isUser((await loadAccounts())[source], username)) return null;

  const stored = new Set((await getAllGames()).map((game) => game.id));
  const games = fetched.filter((game) => !stored.has(game.id));
  onProgress(`Saving ${games.length} games…`);
  await putGames(games);

  const account: LinkedAccount = {
    source,
    username: username.trim(),
    ratings,
    lastSyncedAt: startedAt,
    gameCount: await countGames(source),
  };
  await saveAccounts({ ...(await loadAccounts()), [source]: account });
  // Signed-in users get a copy in their account; this never blocks the import.
  void backUpGames(games, account);
  return { account, added: games.length };
}

export async function unlinkAccount(source: Source) {
  await deleteGames(source);
  const accounts = await loadAccounts();
  delete accounts[source];
  await saveAccounts(accounts);
}
