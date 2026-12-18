import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useCoachData } from '../coach/useCoachData';
import { loadLog, streak } from '../train/log';
import { loadDeck, type Deck } from '../train/srs';
import { collectLessons, groupByUnit } from './lesson';
import { loadProgress, type LessonProgress } from './progress';

/** Your lessons, in teaching order, with progress, kept fresh on focus. */
export function useLessons() {
  const coach = useCoachData();
  const [progress, setProgress] = useState<LessonProgress | null>(null);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [days, setDays] = useState(0);

  const reload = useCallback(async () => {
    const [p, d, log] = await Promise.all([loadProgress(), loadDeck(), loadLog()]);
    setProgress(p);
    setDeck(d);
    setDays(streak(log));
  }, []);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const units = useMemo(() => groupByUnit(collectLessons(coach.games, coach.analyses)), [coach.games, coach.analyses]);
  const lessons = useMemo(() => units.flatMap((u) => u.lessons), [units]);

  return {
    loading: coach.loading || !progress || !deck,
    analysed: coach.analyses.size,
    games: coach.games.length,
    units,
    lessons,
    progress: progress ?? {},
    deck: deck ?? {},
    streak: days,
    reload,
  };
}
