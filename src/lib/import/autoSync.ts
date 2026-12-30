import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { loadAccounts, syncAccount } from './index';

// Keeps linked accounts up to date without the player asking: checks for new
// games when the app opens and each time it comes back to the front.

/** Flicking between apps shouldn't ask the sites again every time. */
const MIN_GAP_MS = 5 * 60_000;

let running: Promise<void> | null = null;
/** Counts failed checks too, which leave `lastSyncedAt` as it was. */
let lastTriedAt = 0;
let version = 0;
const listeners = new Set<() => void>();

async function syncLinked() {
  let changed = false;
  for (const account of Object.values(await loadAccounts())) {
    if (Date.now() - account.lastSyncedAt < MIN_GAP_MS) continue;
    try {
      changed = (await syncAccount(account.source, account.username, () => {})) !== null || changed;
    } catch {
      // Offline, or the site is down: the next opening tries again.
    }
  }
  if (!changed) return;
  version++;
  for (const listener of listeners) listener();
}

/** Checks every linked account for new games, unless one was checked moments ago. */
export function autoSync(): Promise<void> {
  if (running) return running;
  if (Date.now() - lastTriedAt < MIN_GAP_MS) return Promise.resolve();
  lastTriedAt = Date.now();
  running = syncLinked()
    .catch(() => {})
    .finally(() => {
      running = null;
    });
  return running;
}

/** Turns automatic syncing on for as long as the app is open. */
export function useAutoSync() {
  useEffect(() => {
    autoSync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') autoSync();
    });
    return () => subscription?.remove();
  }, []);
}

/** Goes up each time an automatic sync finishes, so screens know to reload. */
export function useSyncVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => version,
  );
}
