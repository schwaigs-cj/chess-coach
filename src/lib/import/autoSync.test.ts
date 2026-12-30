import { beforeEach, describe, expect, it, vi } from 'vitest';

const data = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    multiRemove: async (keys: string[]) => keys.forEach((k) => data.delete(k)),
  },
}));
vi.mock('react-native', () => ({ AppState: { addEventListener: vi.fn() } }));
vi.mock('../sync', () => ({ backUpGames: vi.fn() }));

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 30, 12);

/** What Chess.com lists right now. */
let listed: { id: string; endedAt: number }[] = [];
let duringFetch: () => Promise<void> = async () => {};
const player = (username: string) => ({ username, rating: 1200, result: 'win' });
const fetchMock = vi.fn(async (url: string) => {
  let body: unknown;
  if (url.endsWith('/stats')) body = { chess_rapid: { last: { rating: 1234 } } };
  else if (url.endsWith('/archives')) body = { archives: ['https://api.chess.com/pub/player/me/games/2026/12'] };
  else {
    await duringFetch();
    body = {
      games: listed.map((g) => ({
        url: `https://www.chess.com/game/live/${g.id}`,
        pgn: '1. e4 *',
        end_time: g.endedAt / 1000,
        time_class: 'rapid',
        rules: 'chess',
        white: player('me'),
        black: { ...player('them'), result: 'resigned' },
      })),
    };
  }
  return { ok: true, status: 200, json: async () => body };
});

async function fresh() {
  vi.resetModules();
  const { autoSync } = await import('./autoSync');
  const { loadAccounts, syncAccount, unlinkAccount } = await import('./index');
  const { getAllGames } = await import('../gameStore');
  return { autoSync, loadAccounts, syncAccount, unlinkAccount, ids: async () => (await getAllGames()).map((g) => g.id) };
}

beforeEach(() => {
  data.clear();
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  duringFetch = async () => {};
  listed = [{ id: '1', endedAt: NOW - 60 * MINUTE }];
});

describe('automatic sync', () => {
  it('does nothing until an account is linked', async () => {
    const app = await fresh();
    await app.autoSync();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('brings in new games, but not again within a few minutes', async () => {
    const app = await fresh();
    await app.syncAccount('chesscom', 'me', () => {});
    listed.push({ id: '2', endedAt: NOW + 20 * MINUTE });
    fetchMock.mockClear();
    await app.autoSync();
    expect(fetchMock).not.toHaveBeenCalled();

    vi.setSystemTime(NOW + 30 * MINUTE);
    await app.autoSync();
    expect(await app.ids()).toEqual(['chesscom-2', 'chesscom-1']);
    expect((await app.loadAccounts()).chesscom).toMatchObject({ gameCount: 2, lastSyncedAt: NOW + 30 * MINUTE });
  });

  it('picks up a game the site listed late, and counts only new ones', async () => {
    const app = await fresh();
    await app.syncAccount('chesscom', 'me', () => {});
    listed.push({ id: 'late', endedAt: NOW - 10 * MINUTE });
    vi.setSystemTime(NOW + 30 * MINUTE);
    expect(await app.syncAccount('chesscom', 'me', () => {})).toMatchObject({ added: 1 });
    expect(await app.ids()).toContain('chesscom-late');
  });

  it('leaves an account unlinked if that happened mid-sync', async () => {
    const app = await fresh();
    await app.syncAccount('chesscom', 'me', () => {});
    vi.setSystemTime(NOW + 30 * MINUTE);
    duringFetch = () => app.unlinkAccount('chesscom');
    await app.autoSync();
    expect(await app.loadAccounts()).toEqual({});
    expect(await app.ids()).toEqual([]);
  });

  it('survives a failed check and tries again later', async () => {
    const app = await fresh();
    await app.syncAccount('chesscom', 'me', () => {});
    vi.setSystemTime(NOW + 30 * MINUTE);
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    await app.autoSync();
    expect((await app.loadAccounts()).chesscom?.lastSyncedAt).toBe(NOW);
    vi.setSystemTime(NOW + 60 * MINUTE);
    await app.autoSync();
    expect((await app.loadAccounts()).chesscom?.lastSyncedAt).toBe(NOW + 60 * MINUTE);
  });
});
