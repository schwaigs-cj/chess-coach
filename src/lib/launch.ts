import { useSyncExternalStore } from 'react';

// Whether the opening animation has left the screen, so nothing plays behind it.
let over = false;
const listeners = new Set<() => void>();

export function launchOver() {
  over = true;
  listeners.forEach((tell) => tell());
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

export const useLaunchOver = () => useSyncExternalStore(subscribe, () => over, () => over);
