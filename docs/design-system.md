# Blunder Buster design system

The tokens live in [`src/lib/theme.ts`](../src/lib/theme.ts). The logo and every icon file are
built from one definition by `npm run icons` ([`scripts/make-icons.mjs`](../scripts/make-icons.mjs)).
This page says how to use them.

## The idea

A pawn taking off like a rocket at dusk: the most ordinary piece on the board, going up. That is the
player. Plum is the night and amber is the flame. Three colours do the work in the app: **amber is the
action, sky blue is the right move, coral is the mistake.** The only green is a board you can pick
in Settings.

## Logo

| File | Use |
| --- | --- |
| `assets/brand/icon.svg` | The pawn on its plum tile, with the flame spreading to the full width, like Home in small. App icon, social image, anywhere with an unknown background. |
| `assets/brand/mark.svg` | The pawn alone, for dark surfaces. |
| `assets/brand/mark-mono.svg` | One colour (white), for stamps and Android's themed icons. |
| `<Logo />`, `<Mark />`, `<HomeButton />` in `src/components/Logo.tsx` | In the app. `Logo` adds the name, with "Buster" in amber. `HomeButton` is the mark in the top bar, which goes Home. |

- In the app the mark lives in the top bar only. The coach's messages don't carry it.
- The pawn is the one you play with: the same piece art as the board. It is always upright and
  cream, with a coral flame and an amber core. No fins, no tilt, no other colours.
- Keep clear space around it of at least the width of the pawn's head.
- Don't place the two-colour mark on a light or busy background. Use the tile version there.
- The name is always two words, both capitalised: Blunder Buster.

## Motion

The app opens with the pawn on a dark curtain. It rumbles, rockets up the screen, and pulls the
curtain off after it, so the app is wiped into view from the bottom with an amber and a coral band
trailing the edge (`src/components/LaunchScreen.tsx`). It runs once per start and takes about a
second and a half. With Reduce Motion on, the curtain fades instead.

When the app opens, the pawn stands in front of the rating on Home, then slides up on a flame as wide
as the screen and leaves the rating showing
(`src/components/Poster.tsx`). At the end of the tour it rises and hovers on its exhaust
(`src/components/Rocket.tsx`). The tour's boards play their moves over and over. Both hold still
with Reduce Motion on.

Elsewhere motion is functional: pieces glide between squares, nothing bounces or loops.

The one exception is finishing a lesson or a practice set: a single burst of amber, coral and pink
sparks (the rocket's exhaust) behind the finish card, under a second, once (`Burst` in
`src/components/LessonBits.tsx`). It is skipped when Reduce Motion is on.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#1E0B27` | Text fields, the splash screen. |
| `bg` | `#2C1338` | Screen background and header. |
| `panel` | `#3C1E4A` | Cards and lists. |
| `surface` | `#543062` | Secondary buttons, unselected chips, tiles on a card. |
| `surfaceHigh` | `#6B417B` | The current item in a list on `surface`. |
| `border` | `#53325F` | Dividers, graph and bar tracks. |
| `text` | `#FFF3E2` | Body text and headings. |
| `textDim` | `#D0B8D2` | Supporting text. |
| `textMuted` | `#AE93B5` | Least important text and neutral marks. Not for body copy. |
| `accent` | `#FFB52E` | The one action colour: primary buttons, links, selected chips, progress. |
| `accentText` | `#2C1338` | Text on `accent` and on any `feature` colour. Never white. |
| `accentTrack` | `accentText` at 22% | The empty part of a bar on `accent`. |
| `blunder` / `danger` | `#FF5A45` | Blunders, losses, errors, destructive actions. Never a primary action. |
| `correct` / `lesson` | `#86C8FF` / `#F3A7C4` | The coach after a right answer, and the line to remember. |
| `tint.correct` / `.incorrect` / `.lesson` | dark fills | Behind the coach's text in those states. Always with a word as well ("Not quite"). |

Move grades (`theme.grade`) run best to worst: `best` `#86C8FF`, `good` `#B9D9F2`,
`inaccuracy` `#FFD36B`, `mistake` `#FF9747`, `blunder` `#FF5A45`. Cool is good and warm is bad, which also
works for people who can't tell red from green. Always pair a grade colour
with its word; colour alone is not enough.

The board is the classic light and dark brown, so it stays apart from the plum around it. Settings also
offers purple, stone gray, soft blue, soft green and rose (`theme.boards`, `useBoardColor`). Every board follows the choice, and the
marks on it (`theme.board`) are the same on all three: amber for the last move. Arrows are sky blue for the right move and coral for the mistake. Pieces
stay the classic set players know, with our own pawn (`assets/pieces/pl.svg`). Small pictures of a
position use the same squares.

Each feature has a colour (`theme.feature`) for its Home tile and its part of the tour.

## Type

Gabarito for everything that speaks up (headings, numbers, buttons, the coach), and the system font
for reading. Use `<Txt variant="…">` rather than setting styles by hand. Each Gabarito weight is its
own font family, so never add `fontWeight` to those. Keep Gabarito's line height near 1.2 times its size:
iPhone cuts the top off tighter lines, and browsers don't, so it never shows on the web
(`src/lib/textFit.test.ts` checks this).

| Style | Size / line | Font | Use |
| --- | --- | --- | --- |
| `poster` / `posterShort` | 148 / 178, 112 / 135 | Gabarito 800 | The rating on Home, and on short screens. |
| `hero` | 96 / 100 | Gabarito 800 | A final score. |
| `display` | 48 / 52 | Gabarito 800 | One big number or line. |
| `headline` | 32 / 36 | Gabarito 800 | A page's own title, statistics. |
| `title` | 23 / 28 | Gabarito 800 | Sections and main cards. |
| `coach` | 20 / 26 | Gabarito 700 | What the coach says in a bubble. |
| `heading` | 18 / 23 | Gabarito 700 | Buttons, row titles. |
| `label` | 15 / 20 | Gabarito 700 | Chips, links, small headings. Sentence case, never all capitals. |
| `body` | 15 / 22 | System | Explanations and coach notes. |
| `small` | 13 / 19 | System | Supporting lines, captions. |
| `badge` | 10 / 14 | System 900 | Marks inside a coloured badge. |

## Space and shape

- Spacing (`space`): 4, 8, 12, 16, 24, 32. Cards pad 16; groups sit 24 apart.
- Radius (`radius`): 6 for small marks, 12 for buttons, 16 for cards, pill for chips.
- Fixed sizes (`size`): 44 is the smallest tap target, buttons are 52 high.
- Screens are one centred column, 560 wide at most (`size.column`).

## Components

- **Button** (`src/components/Button.tsx`): one primary (amber, dark text) per screen; `secondary`
  (`surface`) for the other real choice, `quiet` (text only) for ways out. `onAccent` swaps the colours
  for a button on amber. `IconButton` for icons.
- **Card** (`src/components/Card.tsx`): `panel` fill, no border and no shadow. `ListGroup` and
  `ListRow` for places to go.
- **Icon** (`src/components/Icon.tsx`): line icons drawn in the app, no icon font.
- **CoachBubble** (`src/components/CoachBubble.tsx`): the coach talking. One idea per bubble; tones
  `neutral`, `hint`, `correct`, `incorrect`, `lesson`.
- **Chip** (`src/components/Chip.tsx`): pill; `surface` when off, `accent` with `accentText` when on.
- **Screen, Section, Empty, BoardScreen, Column** (`src/components/Screen.tsx`): the layout of every
  page. `Screen` for pages you read, `BoardScreen` with `Column` for pages you play on. `Empty` says
  what will be there and gives the one button that gets it.
- **MiniBoard, PositionRow**: a real position as a picture, alone and as a list row. `src/lib/scenes` picks the position and the part of the board to show.
- **Stats**: up to three numbers with what they count. **RatingBar**: the rating between two
  round numbers. **PieceTile**: a way to practise on Home, just a name
  and its piece, large and faint. **Field**: a text box. **TextLink**: a small action beside the main one.
- **Progress and bars**: `border` track, `accent` fill; a grade colour when the bar shows a grade.

## Voice

Direct and specific, like a coach at the board. Say what happened and what to do next
("You left the knight undefended. Check what each move stops guarding."). No exclamation
marks, no scolding, and the word "blunder" only for moves the engine graded as one.

In reviews and puzzles the coach talks to a 400-rated player: pieces by name, the move in notation
only when asking about it, no percentages, one idea per message. The words live in
`src/lib/coach/plain.ts` and only say what the saved analysis or the board can prove.

## Home and the tour

The two showpiece screens. Home is a poster (`src/components/Poster.tsx`): the pawn you play with takes
off on a flame as wide as the screen, and the flame holds the rating and today's one task. The pawn
takes the height the words leave free, so the button stays on the first screen of any iPhone the app runs on, from the SE up. When the task comes
from a piece moved to where something cheaper takes it, the headline says so ("Your queen walked into a
pawn", `walkedInto` in `src/lib/scenes`). Below it are a `PieceTile` per feature and the last loss.
Everything else is in the menu. The tour (`src/app/welcome.tsx`) opens by
itself once, for someone with no account, games or placement, and starts with a checkmate to play.
Its steps are in `src/components/tourSteps.ts`.

## Pictures and words

- Show a position where another app would show an icon, and make it a true one: the user's own
  mistake, the end of the opening line, the start of the drill.
- Lists are plain rows with a board, not a card each. Cards are for the thing to do next.
- Flat colour only. No glows, gradients, stars or fading scenery behind the content.
- No line on the left edge of a card, no capitals for labels, no strings joined with dots. Write the
  sentence instead ("Dec 27, rapid, as White").
- A button says what happens ("Start the lesson"), on one line.

## Not done yet

Every screen uses the tokens (`src/lib/designTokens.test.ts` checks it). There is no light theme.
