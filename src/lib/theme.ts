/**
 * Blunder Buster design tokens. The reference, with usage rules, is
 * docs/design-system.md; the logo is built by scripts/make-icons.mjs.
 *
 * Two colours do the work: `accent` (teal) is the action and the fix,
 * `blunder` (coral) is the mistake. Coral is never used for actions.
 */
export const theme = {
  // Surfaces, darkest to lightest.
  ink: '#1E1C19',
  panel: '#262522',
  bg: '#302e2b',
  surface: '#45423e',
  surfaceHigh: '#55524d',
  border: '#403d39',

  // Text.
  text: '#f1f1f0',
  textDim: '#a8a6a2',
  textMuted: '#8b8987',

  // Brand.
  accent: '#2ED3B0',
  accentText: '#0C2620',
  blunder: '#F0604D',
  danger: '#F0604D',

  // Results: what the coach shows after a try. Each has a fill to sit behind text.
  correct: '#7CCB6B',
  lesson: '#F0C15C',
  tint: { correct: '#28392B', incorrect: '#43292A', lesson: '#3D3524' },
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
  sky: { top: '#0B1716', middle: '#12302C', star: '#ffffff', card: 'rgba(24, 38, 36, 0.93)', cardEdge: 'rgba(46, 211, 176, 0.33)', track: 'rgba(255, 255, 255, 0.18)' },
  feature: { review: '#F0604D', lessons: '#7CCB6B', puzzles: '#2ED3B0', openings: '#5FA8E8', endgames: '#F0C15C', play: '#E2789A' },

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
export const size = { tap: 44, button: 52, icon: 22, badge: 20, bar: 8, evalBar: 14, dot: 8, edge: 4, column: 560, tile: 116, tileIcon: 28, tileArt: 92 } as const;

/** Below this height the coach's text gets smaller, so the board and buttons still fit. */
export const SHORT_SCREEN = 700;

/** Text styles. The app uses the system font throughout. */
export const type = {
  hero: { fontSize: 84, lineHeight: 90, fontWeight: '800' },
  display: { fontSize: 44, lineHeight: 48, fontWeight: '800' },
  headline: { fontSize: 30, lineHeight: 35, fontWeight: '800' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '800' },
  coach: { fontSize: 19, lineHeight: 26, fontWeight: '700' },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  small: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  badge: { fontSize: 10, lineHeight: 14, fontWeight: '900' },
} as const;
