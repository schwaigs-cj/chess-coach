import { backUpGames } from '../sync';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { countGames, deleteGames, putGames } from '../gameStore';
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
 * Links an account (or refreshes one already linked): fetches current ratings
 * and every game played since the last sync, and stores them on the device.
 * Returns the updated account and how many new games arrived.
 */
export async function syncAccount(source: Source, username: string, onProgress: Progress) {
  const accounts = await loadAccounts();
  const existing = accounts[source];
  // Switching to a different username starts that site over.
  const sameUser = existing?.username.toLowerCase() === username.trim().toLowerCase();
  if (existing && !sameUser) await deleteGames(source);
  const since = sameUser ? existing?.lastSyncedAt : undefined;
  const startedAt = Date.now();

  onProgress('Checking account…');
  const ratings =
    source === 'chesscom' ? await fetchChessComRatings(username) : await fetchLichessRatings(username);
  const games =
    source === 'chesscom'
      ? await fetchChessComGames(username, since, onProgress)
      : await fetchLichessGames(username, since, onProgress);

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
