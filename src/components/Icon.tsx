import Svg, { Path } from 'react-native-svg';
import { size as sizes, theme } from '../lib/theme';

// Line icons on a 24-unit grid, drawn here so the app needs no icon font.
const PATHS = {
  close: 'M6 6 L18 18 M18 6 L6 18',
  chevron: 'M9 5 L16 12 L9 19',
  back: 'M15 5 L8 12 L15 19',
  first: 'M17 5 L10 12 L17 19 M6 5 V19',
  last: 'M7 5 L14 12 L7 19 M18 5 V19',
  check: 'M5 12.5 L10 17.5 L19 7',
  sound: 'M4 9.5 V14.5 H7.5 L12 18.5 V5.5 L7.5 9.5 Z M15.5 9 C17 10.5 17 13.5 15.5 15 M18 6.5 C21 9.5 21 14.5 18 17.5',
  muted: 'M4 9.5 V14.5 H7.5 L12 18.5 V5.5 L7.5 9.5 Z M16 9.5 L21 14.5 M21 9.5 L16 14.5',
  replay: 'M5 12 A7 7 0 1 0 8 6.3 M8 2.8 V6.8 H12',
  lesson: 'M12 4 A5.5 5.5 0 0 0 9 14.2 V17 H15 V14.2 A5.5 5.5 0 0 0 12 4 Z M10 20.5 H14',
  puzzle: 'M4.5 8.5 H8.5 A2.5 2.5 0 1 1 13.5 8.5 H17.5 V12 A2.5 2.5 0 1 1 17.5 17 V20.5 H4.5 Z',
  opening: 'M12 6.5 C9.5 4.8 6.5 4.5 4 5.2 V18.5 C6.5 17.8 9.5 18 12 19.8 C14.5 18 17.5 17.8 20 18.5 V5.2 C17.5 4.5 14.5 4.8 12 6.5 Z M12 6.5 V19.8',
  endgame: 'M6 21 V4 M6 5 H18.5 L15.5 9 L18.5 13 H6',
  play: 'M8 5 L19 12 L8 19 Z',
  games: 'M4 5 H20 V19 H4 Z M4 12 H20 M12 5 V19',
  plan: 'M5 6 H19 V20 H5 Z M5 10.5 H19 M9 3.5 V7 M15 3.5 V7',
  insights: 'M5 20 V13 M12 20 V5 M19 20 V9.5',
  account: 'M12 12 A4 4 0 1 0 12 4 A4 4 0 1 0 12 12 Z M4.5 20.5 C5.5 16.5 8.5 15 12 15 C15.5 15 18.5 16.5 19.5 20.5',
  lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11',
  minus: 'M6 12 H18',
  plus: 'M6 12 H18 M12 6 V18',
  menu: 'M4 7 H20 M4 12 H20 M4 17 H20',
  settings: 'M4 7.5 H20 M4 16.5 H20 M9 5 V10 M15 14 V19',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, color = theme.text, size = sizes.icon }: { name: IconName; color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={PATHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
