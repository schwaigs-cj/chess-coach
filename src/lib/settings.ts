import AsyncStorage from '@react-native-async-storage/async-storage';

export type Settings = {
  /** Training time the study plan is built around. */
  weeklyMinutes: number;
};

const KEY = 'settings.v1';
export const DEFAULT_SETTINGS: Settings = { weeklyMinutes: 210 };

export async function loadSettings(): Promise<Settings> {
  const raw = await AsyncStorage.getItem(KEY);
  return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
}

export async function saveSettings(settings: Settings) {
  await AsyncStorage.setItem(KEY, JSON.stringify(settings));
}

/** Every key the app keeps in simple storage, for "delete my data". */
export const STORAGE_KEYS = [KEY, 'placement.v1', 'accounts.v1', 'srs.v1', 'trainlog.v1'];
