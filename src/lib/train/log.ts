import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Category } from '../coach/advice';

// A simple record of training done, in minutes per category per day. The
// minutes are estimates per activity, which is enough to show whether the
// week matches the plan.

export type Activity = 'puzzle' | 'own-mistake' | 'opening-line' | 'endgame-drill' | 'game-played' | 'game-reviewed';

const ACTIVITY: Record<Activity, { category: Category; minutes: number }> = {
  puzzle: { category: 'tactics', minutes: 1.5 },
  'own-mistake': { category: 'tactics', minutes: 1.5 },
  'opening-line': { category: 'openings', minutes: 3 },
  'endgame-drill': { category: 'endgames', minutes: 5 },
  'game-played': { category: 'play', minutes: 15 },
  'game-reviewed': { category: 'strategy', minutes: 8 },
};

export type TrainingLog = Record<string, Partial<Record<Category, number>>>;

const KEY = 'trainlog.v1';

export const dayKey = (at = new Date()) =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;

export async function loadLog(): Promise<TrainingLog> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as TrainingLog) : {};
}

export async function logActivity(activity: Activity, at = new Date()) {
  const log = await loadLog();
  const { category, minutes } = ACTIVITY[activity];
  const day = (log[dayKey(at)] ??= {});
  day[category] = (day[category] ?? 0) + minutes;
  await AsyncStorage.setItem(KEY, JSON.stringify(log));
}

/** Minutes per category over the last seven days, today included. */
export function lastWeek(log: TrainingLog, now = new Date()): Record<Category, number> {
  const totals: Record<Category, number> = { tactics: 0, play: 0, endgames: 0, openings: 0, strategy: 0 };
  for (let i = 0; i < 7; i++) {
    const day = log[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))];
    if (!day) continue;
    for (const [category, minutes] of Object.entries(day)) totals[category as Category] += minutes ?? 0;
  }
  return totals;
}

/** Consecutive days with any training, counting back from today (or yesterday). */
export function streak(log: TrainingLog, now = new Date()) {
  let days = 0;
  for (let i = 0; i < 366; i++) {
    const day = log[dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))];
    const trained = day && Object.values(day).some((m) => (m ?? 0) > 0);
    if (trained) days++;
    else if (i > 0) break;
  }
  return days;
}

export const clearLog = () => AsyncStorage.removeItem(KEY);
