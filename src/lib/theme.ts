/**
 * Blunder Buster design tokens. The reference, with usage rules, is
 * docs/design-system.md; the logo is built by scripts/make-icons.mjs.
 *
 * The colours are a rocket at dusk: plum for the night, amber for the flame.
 * `accent` (amber) is the action, `correct` (sky blue) is the right move and
 * `blunder` (coral) is the mistake. Coral is never used for actions.
 */
export const theme = {
  // Surfaces, darkest to lightest.
  ink: '#1E0B27',
  bg: '#2C1338',
  panel: '#3C1E4A',
  surface: '#543062',
  surfaceHigh: '#6B417B',
  border: '#53325F',

  // Text.
  text: '#FFF3E2',
  textDim: '#D0B8D2',
  textMuted: '#AE93B5',

  // Brand.
  accent: '#FFB52E',
  /** The empty part of a bar on `accent`. */
  accentTrack: 'rgba(44, 19, 56, 0.22)',
  /** Text on `accent`, and on any of the `feature` colours. */
  accentText: '#2C1338',
  blunder: '#FF5A45',
  danger: '#FF5A45',

  // Results: what the coach shows after a try. Each has a fill to sit behind text.
  correct: '#86C8FF',
  lesson: '#F3A7C4',
  tint: { correct: '#29406B', incorrect: '#551A2C', lesson: '#5E2A58' },
  /** Marks on a coloured badge. */
  onBadge: '#2C1338',

  // Move grades, best to worst: cool for good moves, warm for bad ones, so
  // they can be told apart without relying on red and green.
  grade: {
    best: '#86C8FF',
    good: '#B9D9F2',
    inaccuracy: '#FFD36B',
    mistake: '#FF9747',
    blunder: '#FF5A45',
  },

  // Extra review labels shown on the game review screen.
  label: {
    brilliant: '#C9A0FF',
    great: '#5FB2F5',
    excellent: '#A3D2F7',
    book: '#D9B48A',
    miss: '#F082AC',
  },

  // One colour per feature. All are light enough to carry `accentText`.
  feature: { review: '#FF8A4C', lessons: '#FFF3E2', puzzles: '#FF5A45', openings: '#FFB52E', endgames: '#F3A7C4', play: '#B58AD6' },

  /** The squares, by the colour picked in Settings (`useBoardColor`). Brown is the default. */
  boards: {
    brown: { light: '#F0D9B5', dark: '#B58863' },
    purple: { light: '#FBE6C6', dark: '#9C6697' },
    stone: { light: '#EDE6E3', dark: '#8F8794' },
    blue: { light: '#E8E6F2', dark: '#7C82B8' },
    green: { light: '#E6EBDD', dark: '#6F9C86' },
    rose: { light: '#F8E6E6', dark: '#BF7C8E' },
  },

  /** What goes on top of a square, the same on every board. */
  board: {
    selected: 'rgba(255, 181, 46, 0.9)',
    lastMove: 'rgba(255, 181, 46, 0.55)',
    premove: 'rgba(214, 79, 62, 0.75)',
    check: 'rgba(224, 48, 40, 0.75)',
    hint: 'rgba(44, 19, 56, 0.55)',
  },
} as const;

/** Spacing steps. Gaps and padding come from this scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Corner radii. */
export const radius = { sm: 6, md: 12, lg: 16, pill: 999 } as const;

/** Fixed sizes: the smallest tap target, buttons, icons and thin bars. */
export const size = { tap: 44, button: 52, icon: 22, badge: 20, bar: 8, evalBar: 14, ratingBar: 272, dot: 8, edge: 4, column: 560, tileIcon: 28, tile: 140, tilePiece: 168, thumb: 76, swatch: 88, clock: 92 } as const;

/** Below this height the coach's text gets smaller, so the board and buttons still fit. */
export const SHORT_SCREEN = 700;

/**
 * Gabarito, for everything that speaks up: headings, buttons, numbers and the
 * coach. Reading text stays in the system font. Each weight is its own family,
 * so never add `fontWeight` to these. Loaded in src/app/_layout.tsx.
 */
export const font = { heavy: 'Gabarito_800ExtraBold', bold: 'Gabarito_700Bold' } as const;

/**
 * Text styles. iPhone cuts the top off Gabarito when `lineHeight` is much under 1.2
 * times `fontSize`, and browsers don't, so textFit.test.ts checks every one. To set big
 * text tighter, keep the line tall and pull its neighbours in with a negative margin.
 */
export const type = {
  poster: { fontFamily: font.heavy, fontSize: 148, lineHeight: 178, marginVertical: -25, letterSpacing: -4 },
  posterShort: { fontFamily: font.heavy, fontSize: 112, lineHeight: 135, marginVertical: -19, letterSpacing: -3 },
  hero: { fontFamily: font.heavy, fontSize: 96, lineHeight: 100 },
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
