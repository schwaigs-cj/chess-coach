import { describe, expect, it, vi } from 'vitest';

// iPhone path: no IndexedDB, so the store falls back to AsyncStorage.
vi.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  const later = <T>(value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), Math.random() * 5));
  return {
    default: {
      getItem: (key: string) => later(data.get(key) ?? null),
      setItem: (key: string, value: string) => later(void data.set(key, value)),
      multiRemove: (keys: string[]) => later(void keys.forEach((k) => data.delete(k))),
    },
  };
});

const { clearAllGameData, getAllAnalyses, putAnalysis } = await import('./gameStore');

describe('game store on iPhone', () => {
  it('keeps every analysis when several engines save at once', async () => {
    const saves = Array.from({ length: 12 }, (_, i) =>
      putAnalysis({ gameId: `g${i}`, depth: 14 } as unknown as Parameters<typeof putAnalysis>[0]),
    );
    await Promise.all(saves);
    expect((await getAllAnalyses()).map((a) => a.gameId).sort()).toHaveLength(12);
    await clearAllGameData();
    expect(await getAllAnalyses()).toEqual([]);
  });
});
