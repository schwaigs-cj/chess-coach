# Blunder Buster design system

The tokens live in [`src/lib/theme.ts`](../src/lib/theme.ts). The logo and every icon file are
built from one definition by `npm run icons` ([`scripts/make-icons.mjs`](../scripts/make-icons.mjs)).
This page says how to use them.

## The idea

A blunder is written `??` in chess notation. The brand is that mark, struck out: **coral is the
mistake, teal is the fix.** Everything else stays quiet so the board and those two colours carry
the screen.

## Logo

| File | Use |
| --- | --- |
| `assets/brand/icon.svg` | The mark on its dark tile. App icon, social image, anywhere with an unknown background. |
| `assets/brand/mark.svg` | The mark alone, for dark surfaces. |
| `assets/brand/mark-mono.svg` | One colour (white), for stamps and Android's themed icons. |
| `<Logo />`, `<Mark />` in `src/components/Logo.tsx` | In the app. `Logo` adds the name, with "Buster" in teal. |

- Keep clear space around the mark of at least one dot's width.
- Don't recolour the two halves, rotate the mark, or place the two-colour mark on a light or
  busy background. Use the tile version there.
- The name is always two words, both capitalised: Blunder Buster.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#1E1C19` | Icon tile; text on teal or coral fills. |
| `panel` | `#262522` | Cards, the header. |
| `bg` | `#302E2B` | Screen background. |
| `surface` | `#45423E` | Secondary buttons, unselected chips, tiles on a card. |
| `surfaceHigh` | `#55524D` | The current item in a list on `surface`. |
| `border` | `#403D39` | Dividers, graph and bar tracks. |
| `text` | `#F1F1F0` | Body text and headings. |
| `textDim` | `#A8A6A2` | Supporting text. |
| `textMuted` | `#8B8987` | Least important text and neutral marks. Not for body copy. |
| `accent` | `#2ED3B0` | The one action colour: primary buttons, links, selected chips, progress. |
| `accentText` | `#0C2620` | Text on an `accent` fill. Never white. |
| `blunder` / `danger` | `#F0604D` | Blunders, losses, errors, destructive actions. Never a primary action. |

Move grades (`theme.grade`) run best to worst: `best` `#7CCB6B`, `good` `#A3CF94`,
`inaccuracy` `#F0C15C`, `mistake` `#E6912C`, `blunder` `#F0604D`. Always pair a grade colour
with its word; colour alone is not enough.

The board keeps its own wooden palette (`theme.board`). Brand colours don't go on the squares.

## Type

The system font, six styles (`type` in the theme file):

| Style | Size / line | Weight | Use |
| --- | --- | --- | --- |
| `display` | 44 / 48 | 800 | One big number per screen (rating, score). |
| `title` | 20 / 26 | 800 | Card titles. |
| `heading` | 17 / 22 | 700 | Buttons, row titles. |
| `body` | 15 / 22 | 400 | Explanations and coach notes. |
| `small` | 13 / 19 | 400 | Supporting lines, captions. |
| `label` | 12 / 16 | 800, uppercase | Section labels such as "Next up". |

## Space and shape

- Spacing (`space`): 4, 8, 12, 16, 24, 32. Cards pad 16 to 18 and stack 12 to 16 apart.
- Radius (`radius`): 6 for small marks, 10 for buttons and rows, 12 for cards, pill for chips.
- Screens are one centred column, 480 wide at most (the board screens go wider).

## Components

- **Button** (`src/components/Button.tsx`): one primary (teal, dark text) per card; everything
  else is secondary (`surface`, light text).
- **Card**: `panel` fill, radius 12, no border and no shadow.
- **Chip**: pill; `surface` when off, `accent` with `accentText` when on.
- **Coach note**: a 3-wide teal rule on the left, a `label`, then `body` text.
- **Progress and bars**: `border` track, `accent` fill; a grade colour when the bar shows a grade.

## Voice

Direct and specific, like a coach at the board. Say what happened and what to do next
("You left the knight undefended. Check what each move stops guarding."). No exclamation
marks, no scolding, and the word "blunder" only for moves the engine graded as one.

## Not done yet

Most screens still set sizes and spacing by hand with the same values; new work should take them
from `space`, `radius` and `type`. There is no light theme.
