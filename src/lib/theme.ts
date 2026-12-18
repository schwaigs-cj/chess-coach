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

  board: {
    light: '#f0d9b5',
    dark: '#b58863',
    selected: 'rgba(20, 85, 30, 0.5)',
    lastMove: 'rgba(155, 199, 0, 0.41)',
    premove: 'rgba(214, 79, 62, 0.75)',
    check: 'rgba(224, 64, 48, 0.7)',
    hint: 'rgba(20, 85, 30, 0.45)',
  },
} as const;

/** Spacing steps. Gaps and padding come from this scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Corner radii. */
export const radius = { sm: 6, md: 10, lg: 12, pill: 999 } as const;

/** Text styles. The app uses the system font throughout. */
export const type = {
  display: { fontSize: 44, lineHeight: 48, fontWeight: '800' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '800' },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  small: { fontSize: 13, lineHeight: 19, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
} as const;
