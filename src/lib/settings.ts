import AsyncStorage from '@react-native-async-storage/async-storage';

/** One of `theme.boards`. */
export type BoardColor = 'brown' | 'purple' | 'stone' | 'blue' | 'green' | 'rose';

export type Settings = {
  /** Training time the study plan is built around. */
  weeklyMinutes: number;
  /** Read the review coach's notes aloud. Off until the player turns it on. */
  coachVoice: boolean;
  boardColor: BoardColor;
};

const KEY = 'settings.v1';
export const DEFAULT_SETTINGS: Settings = { weeklyMinutes: 210, coachVoice: false, boardColor: 'brown' };

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(KEY);
  return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
}

export async function saveSettings(settings: Settings) {
  await AsyncStorage.setItem(KEY, JSON.stringify(settings));
}

/** Every key the app keeps in simple storage, for "delete my data". */
export const STORAGE_KEYS = ['tour.v1', KEY, 'placement.v1', 'accounts.v1', 'srs.v1', 'trainlog.v1', 'lessons.v1'];

/** Changes some settings, keeping whatever else is saved. */
export async function updateSettings(patch: Partial<Settings>) {
  const next = { ...(await loadSettings()), ...patch };
  await saveSettings(next);
  return next;
}
