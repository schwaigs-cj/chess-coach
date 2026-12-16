import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { DEFAULT_SETTINGS, loadSettings, type Settings } from '../settings';
import { lastWeek, loadLog, streak, type TrainingLog } from '../train/log';
import { loadDeck, type Deck } from '../train/srs';
import { buildPlan } from './plan';
import { useCoachData } from './useCoachData';

/** The study plan plus everything it was built from. */
export function usePlan() {
  const data = useCoachData();
  const [deck, setDeck] = useState<Deck>({});
  const [log, setLog] = useState<TrainingLog>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  useFocusEffect(
    useCallback(() => {
      loadDeck().then(setDeck);
      loadLog().then(setLog);
      loadSettings().then(setSettings);
    }, []),
  );

  const plan = useMemo(
    () =>
      buildPlan({
        level: data.level,
        profile: data.profile,
        games: data.games,
        analyses: data.analyses,
        deck,
        done: lastWeek(log),
        weeklyMinutes: settings.weeklyMinutes,
      }),
    [data.level, data.profile, data.games, data.analyses, deck, log, settings.weeklyMinutes],
  );

  return { ...data, plan, settings, setSettings, streak: streak(log) };
}
