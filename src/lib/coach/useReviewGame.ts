import { useEffect, useState } from 'react';
import { analyseNow, analysisAvailable, useAnalysisQueue } from '../analysis/queue';
import type { GameAnalysis } from '../analysis/types';
import { getGame } from '../gameStore';
import type { ImportedGame } from '../import';
import { logActivity } from '../train/log';

/** A stored game and its analysis, analysed now if it hasn't been. `game` is undefined while loading, null when missing. */
export function useReviewGame(id: string) {
  const [game, setGame] = useState<ImportedGame | null | undefined>(undefined);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [failed, setFailed] = useState(false);
  const progress = useAnalysisQueue().running[id];

  useEffect(() => {
    let live = true;
    setGame(undefined);
    setAnalysis(null);
    setFailed(false);
    getGame(id).then((g) => {
      if (!live) return;
      setGame(g ?? null);
      if (g)
        analyseNow(g.id).then((a) => {
          if (!live) return;
          setAnalysis(a);
          setFailed(a === null && analysisAvailable);
        });
    });
    return () => {
      live = false;
    };
  }, [id]);

  return { game, analysis, failed, progress };
}

const reviewed = new Set<string>();

/** Counts a game as reviewed once per session, whether by its key moments or move by move. */
export function logReviewed(gameId: string) {
  if (reviewed.has(gameId)) return;
  reviewed.add(gameId);
  logActivity('game-reviewed');
}
