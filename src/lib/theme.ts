/**
 * Blunder Buster design tokens. The reference, with usage rules, is
 * docs/design-system.md; the logo is built by scripts/make-icons.mjs.
 *
 * Two colours do the work: `accent` (teal) is the action and the fix,
 * `blunder` (coral) is the mistake. Coral is never used for actions.
 * Every surface is a shade of the green the board and the night sky share.
 */
export const theme = {
  // Surfaces, darkest to lightest.
  ink: '#0B1716',
  panel: '#1B3530',
  bg: '#122724',
  surface: '#294842',
  surfaceHigh: '#3A5F57',
  border: '#2B4A44',

  // Text.
  text: '#F1F5F2',
  textDim: '#A9BFB8',
  textMuted: '#86A098',

  // Brand.
  accent: '#2ED3B0',
  accentText: '#0C2620',
  blunder: '#F0604D',
  danger: '#F0604D',

  // Results: what the coach shows after a try. Each has a fill to sit behind text.
  correct: '#7CCB6B',
  lesson: '#F0C15C',
  tint: { correct: '#26482F', incorrect: '#4B2C2C', lesson: '#44401F' },
  /** Marks on a coloured badge. */
  onBadge: '#ffffff',

  // Move grades, best to worst. Lightness falls with quality so they can be
  // told apart without relying on hue.
  grade: {
    best: '#7CCB6B',
    good: '#A3CF94',
    inaccuracy: '#F0C15C',
    mistake: '#E6912C',
    blunder: '#F0604D',
  },

  // Extra review labels shown on the game review screen.
  label: {
    brilliant: '#2ED3B0',
    great: '#5FA8E8',
    excellent: '#96BC4B',
    book: '#C9A57A',
    miss: '#E2789A',
  },

  // Home and the first-login tour: a night sky, and one colour per feature.
  sky: { top: '#0B1716', middle: '#12302C', star: '#ffffff', card: 'rgba(27, 53, 48, 0.94)', track: 'rgba(255, 255, 255, 0.18)' },
  feature: { review: '#F0604D', lessons: '#7CCB6B', puzzles: '#2ED3B0', openings: '#5FA8E8', endgames: '#F0C15C', play: '#E2789A' },

  /** A feature's own board: its colour at the strength of the real board's squares. For small pictures only. */
  room: {
    lessons: { light: '#E1EAD7', dark: '#6A9058' },
    puzzles: { light: '#D9E8E1', dark: '#4F8F82' },
    openings: { light: '#DBE6EE', dark: '#557FA3' },
    endgames: { light: '#F0E7D0', dark: '#A98848' },
    play: { light: '#F0DEE5', dark: '#A3677F' },
  },

  board: {
    light: '#D9E8E1',
    dark: '#4F8F82',
    selected: 'rgba(46, 211, 176, 0.8)',
    lastMove: 'rgba(240, 193, 92, 0.6)',
    premove: 'rgba(214, 79, 62, 0.75)',
    check: 'rgba(224, 64, 48, 0.7)',
    hint: 'rgba(12, 38, 32, 0.55)',
  },
} as const;

/** Spacing steps. Gaps and padding come from this scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Corner radii. */
export const radius = { sm: 6, md: 12, lg: 16, pill: 999 } as const;

/** Fixed sizes: the smallest tap target, buttons, icons and thin bars. */
export const size = { tap: 44, button: 52, icon: 22, badge: 20, bar: 8, evalBar: 14, dot: 8, edge: 4, column: 560, tileIcon: 28, thumb: 76, clock: 92 } as const;

/** Below this height the coach's text gets smaller, so the board and buttons still fit. */
export const SHORT_SCREEN = 700;

/**
 * Gabarito, for everything that speaks up: headings, buttons, numbers and the
 * coach. Reading text stays in the system font. Each weight is its own family,
 * so never add `fontWeight` to these. Loaded in src/app/_layout.tsx.
 */
export const font = { heavy: 'Gabarito_800ExtraBold', bold: 'Gabarito_700Bold' } as const;

/** Text styles. */
export const type = {
  hero: { fontFamily: font.heavy, fontSize: 96, lineHeight: 96 },
  display: { fontFamily: font.heavy, fontSize: 48, lineHeight: 52 },
  headline: { fontFamily: font.heavy, fontSize: 32, lineHeight: 36 },
  title: { fontFamily: font.heavy, fontSize: 23, lineHeight: 28 },
  coach: { fontFamily: font.bold, fontSize: 20, lineHeight: 26 },
  heading: { fontFamily: font.bold, fontSize: 18, lineHeight: 23 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  small: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
  label: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
  badge: { fontSize: 10, lineHeight: 14, fontWeight: '900' },
} as const;
