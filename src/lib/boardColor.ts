import { useSyncExternalStore } from 'react';
import { DEFAULT_SETTINGS, loadSettings, updateSettings, type BoardColor } from './settings';
import { theme } from './theme';

// The board colour the player picked in Settings, shared by every board in the app.
let color: BoardColor = DEFAULT_SETTINGS.boardColor;
const listeners = new Set<() => void>();

const show = (next: BoardColor) => {
  color = next;
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

/** Reads the saved choice. An unknown or unreadable one leaves the board brown. */
export async function loadBoardColor() {
  const saved = await loadSettings().then(
    (s) => s.boardColor,
    () => DEFAULT_SETTINGS.boardColor,
  );
  show(saved in theme.boards ? saved : DEFAULT_SETTINGS.boardColor);
}

/** Changes every board at once, then saves it. */
export async function setBoardColor(next: BoardColor) {
  show(next);
  await updateSettings({ boardColor: next }).catch(() => {});
}

export const useBoardColor = () => useSyncExternalStore(subscribe, () => color, () => color);
