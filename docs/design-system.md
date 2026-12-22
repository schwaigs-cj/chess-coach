# Blunder Buster design system

The tokens live in [`src/lib/theme.ts`](../src/lib/theme.ts). The logo and every icon file are
built from one definition by `npm run icons` ([`scripts/make-icons.mjs`](../scripts/make-icons.mjs)).
This page says how to use them.

## The idea

A pawn taking off like a rocket: the most ordinary piece on the board, going up. That is the
player. Two colours do the work in the app: **teal is the action and the fix, coral is the
mistake.** Everything else stays quiet so the board and those two colours carry the screen.

## Logo

| File | Use |
| --- | --- |
| `assets/brand/icon.svg` | The pawn on its dark tile. App icon, social image, anywhere with an unknown background. |
| `assets/brand/mark.svg` | The pawn alone, for dark surfaces. |
| `assets/brand/mark-mono.svg` | One colour (white), for stamps and Android's themed icons. |
| `<Logo />`, `<Mark />`, `<HomeButton />` in `src/components/Logo.tsx` | In the app. `Logo` adds the name, with "Buster" in teal. `HomeButton` is the mark in the top bar, which goes Home. |

- In the app the mark lives in the top bar only. The coach's messages don't carry it.
- The pawn is always upright and off-white, with a coral flame and an amber core. No fins, no
  tilt, no other colours.
- Keep clear space around it of at least the width of the pawn's head.
- Don't place the two-colour mark on a light or busy background. Use the tile version there.
- The name is always two words, both capitalised: Blunder Buster.

## Motion

The app opens with the pawn on a dark curtain. It rumbles, rockets up the screen, and pulls the
curtain off after it, so the app is wiped into view from the bottom with a teal and a coral band
trailing the edge (`src/components/LaunchScreen.tsx`). It runs once per start and takes about a
second and a half. With Reduce Motion on, the curtain fades instead.

On Home and at the end of the tour the pawn rises into place and hovers on its exhaust
(`src/components/Rocket.tsx`). The tour's boards play their moves over and over. Both hold still
with Reduce Motion on.

Elsewhere motion is functional: pieces glide between squares, nothing bounces or loops.

The one exception is finishing a lesson or a practice set: a single burst of teal, coral and amber
sparks (the rocket's exhaust) behind the finish card, under a second, once (`Burst` in
`src/components/LessonBits.tsx`). It is skipped when Reduce Motion is on.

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
| `correct` / `lesson` | `#7CCB6B` / `#F0C15C` | The coach after a right answer, and the line to remember. |
| `tint.correct` / `.incorrect` / `.lesson` | dark fills | Behind the coach's text in those states. Always with a word as well ("Not quite"). |

Move grades (`theme.grade`) run best to worst: `best` `#7CCB6B`, `good` `#A3CF94`,
`inaccuracy` `#F0C15C`, `mistake` `#E6912C`, `blunder` `#F0604D`. Always pair a grade colour
with its word; colour alone is not enough.

The board has its own calm sage and teal squares (`theme.board`), with amber for the last move, so it
belongs to the app without competing with the accent. Pieces stay the classic set players know.

## Type

The system font, eight styles (`type` in the theme file). Use `<Txt variant="…">` rather than
setting them by hand:

| Style | Size / line | Weight | Use |
| --- | --- | --- | --- |
| `display` | 44 / 48 | 800 | One big number per screen (rating, score). |
| `title` | 20 / 26 | 800 | Card titles. |
| `coach` | 19 / 26 | 700 | What the coach says in a bubble. |
| `heading` | 17 / 22 | 700 | Buttons, row titles. |
| `body` | 15 / 22 | 400 | Explanations and coach notes. |
| `small` | 13 / 19 | 400 | Supporting lines, captions. |
| `label` | 12 / 16 | 800, uppercase | Section labels such as "Next up". |
| `badge` | 10 / 14 | 900 | Marks inside a coloured badge. |

## Space and shape

- Spacing (`space`): 4, 8, 12, 16, 24, 32. Cards pad 16; groups sit 24 apart.
- Radius (`radius`): 6 for small marks, 12 for buttons, 16 for cards, pill for chips.
- Fixed sizes (`size`): 44 is the smallest tap target, buttons are 52 high.
- Screens are one centred column, 560 wide at most (`size.column`).

## Components

- **Button** (`src/components/Button.tsx`): one primary (teal, dark text) per screen; `secondary`
  (`surface`) for the other real choice, `quiet` (text only) for ways out. `IconButton` for icons.
- **Card** (`src/components/Card.tsx`): `panel` fill, no border and no shadow. `ListGroup` and
  `ListRow` for places to go.
- **Icon** (`src/components/Icon.tsx`): line icons drawn in the app, no icon font.
- **CoachBubble** (`src/components/CoachBubble.tsx`): the coach talking. One idea per bubble; tones
  `neutral`, `hint`, `correct`, `incorrect`, `lesson`.
- **Chip** (`src/components/Chip.tsx`): pill; `surface` when off, `accent` with `accentText` when on.
- **Coach note**: a 4-wide teal rule on the left, a `label`, then `body` text.
- **Progress and bars**: `border` track, `accent` fill; a grade colour when the bar shows a grade.

## Voice

Direct and specific, like a coach at the board. Say what happened and what to do next
("You left the knight undefended. Check what each move stops guarding."). No exclamation
marks, no scolding, and the word "blunder" only for moves the engine graded as one.

In reviews and puzzles the coach talks to a 400-rated player: pieces by name, the move in notation
only when asking about it, no percentages, one idea per message. The words live in
`src/lib/coach/plain.ts` and only say what the saved analysis or the board can prove.

## Home and the tour

The two showpiece screens. Both stand on `Sky` (`src/components/Sky.tsx`): a night sky over a
chessboard running to the horizon, with one glow in the colour of what's on screen
(`theme.feature` has a colour per feature). Home is the rating, the rocket, one mission card and a
`FeatureTile` per feature; everything else is in the menu, on the same sky. The tour (`src/app/welcome.tsx`) opens by
itself once, for someone with no account, games or placement, and starts with a checkmate to play.
Its steps are in `src/components/tourSteps.ts`.

## Not done yet

Home, Puzzles and Game Review use the tokens throughout (`src/lib/designTokens.test.ts` checks it).
The other screens still set sizes and spacing by hand with the same values; new work should take them
from `space`, `radius` and `type`. There is no light theme.
