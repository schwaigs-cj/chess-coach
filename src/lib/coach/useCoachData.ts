import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAnalysisQueue } from '../analysis/queue';
import type { GameAnalysis } from '../analysis/types';
import { getAllAnalyses, getAllGames } from '../gameStore';
import { loadAccounts, type ImportedGame, type LinkedAccount } from '../import';
import { useSyncVersion } from '../import/autoSync';
import { loadPlacement, type Placement } from '../placement';
import { levelOf } from './level';
import { buildProfile } from './profile';

/**
 * Everything the coaching screens need, loaded from the device and kept fresh:
 * reloads when the screen regains focus, as background analysis finishes and when
 * new games arrive by themselves.
 */
export function useCoachData() {
  const [games, setGames] = useState<ImportedGame[]>([]);
  const [analyses, setAnalyses] = useState<Map<string, GameAnalysis>>(new Map());
  const [accounts, setAccounts] = useState<LinkedAccount[]>([]);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [loading, setLoading] = useState(true);
  const queue = useAnalysisQueue();
  const synced = useSyncVersion();

  const reload = useCallback(async () => {
    const [g, a, acc, p] = await Promise.all([getAllGames(), getAllAnalyses(), loadAccounts(), loadPlacement()]);
    setGames(g);
    setAnalyses(new Map(a.map((x) => [x.gameId, x])));
    setAccounts(Object.values(acc));
    setPlacement(p);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  // Refresh every few finished analyses rather than on each one.
  const tick = Math.floor(queue.version / 5);
  const idle = queue.remaining === 0;
  useEffect(() => {
    if (tick > 0 || idle || synced > 0) reload();
  }, [tick, idle, synced, reload]);

  const profile = useMemo(() => buildProfile(games, analyses), [games, analyses]);
  const level = useMemo(() => levelOf(accounts, placement, games), [accounts, placement, games]);

  return { loading, games, analyses, accounts, placement, profile, level, queue, reload };
}
