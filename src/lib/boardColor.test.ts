import { beforeEach, describe, expect, it, vi } from 'vitest';

const data = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
  },
}));
vi.mock('react', () => ({ useSyncExternalStore: (_: unknown, get: () => string) => get() }));

const { loadBoardColor, setBoardColor, useBoardColor: shown } = await import('./boardColor');
const { loadSettings, updateSettings } = await import('./settings');

describe('board colour', () => {
  beforeEach(async () => {
    data.clear();
    await loadBoardColor();
  });

  it('is brown until the player picks another', () => expect(shown()).toBe('brown'));

  it('changes at once, is saved, and leaves other settings alone', async () => {
    await updateSettings({ weeklyMinutes: 90 });
    const saving = setBoardColor('stone');
    expect(shown()).toBe('stone');
    await saving;
    expect(await loadSettings()).toMatchObject({ boardColor: 'stone', weeklyMinutes: 90 });
  });

  it('comes back when the app opens again', async () => {
    await updateSettings({ boardColor: 'purple' });
    await loadBoardColor();
    expect(shown()).toBe('purple');
  });

  it('falls back to brown when the saved choice makes no sense', async () => {
    data.set('settings.v1', '{"boardColor":"plaid"}');
    await loadBoardColor();
    expect(shown()).toBe('brown');
    data.set('settings.v1', 'not json');
    await loadBoardColor();
    expect(shown()).toBe('brown');
  });
});
