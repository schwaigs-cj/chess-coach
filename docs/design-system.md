# Blunder Buster design system

The tokens live in [`src/lib/theme.ts`](../src/lib/theme.ts). The logo and every icon file are
built from one definition by `npm run icons` ([`scripts/make-icons.mjs`](../scripts/make-icons.mjs)).
This page says how to use them.

## The idea

A pawn taking off like a rocket: the most ordinary piece on the board, going up. That is the
player. Two colours do the work in the app: **teal is the action and the fix, coral is the
mistake.** Everything else is a shade of the
same night green as the board, so those two colours carry the screen.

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
| `ink` | `#0B1716` | Text fields, the splash screen. (The icon files keep their own tile, `#1E1C19`.) |
| `bg` | `#122724` | Screen background and header. |
| `panel` | `#1B3530` | Cards and lists. |
| `surface` | `#294842` | Secondary buttons, unselected chips, tiles on a card. |
| `surfaceHigh` | `#3A5F57` | The current item in a list on `surface`. |
| `border` | `#2B4A44` | Dividers, graph and bar tracks. |
| `text` | `#F1F5F2` | Body text and headings. |
| `textDim` | `#A9BFB8` | Supporting text. |
| `textMuted` | `#86A098` | Least important text and neutral marks. Not for body copy. |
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

Each feature has a board of its own for small pictures (`theme.room`): lessons green, puzzles teal,
openings blue, endgames gold, play pink. Anything with a coral arrow for a mistake in a game uses the
real board, where the arrow shows best. Boards you play on are always the real one.

## Type

Gabarito for everything that speaks up (headings, numbers, buttons, the coach), and the system font
for reading. Use `<Txt variant="…">` rather than setting styles by hand. Each Gabarito weight is its
own font family, so never add `fontWeight` to those.

| Style | Size / line | Font | Use |
| --- | --- | --- | --- |
| `hero` | 96 / 96 | Gabarito 800 | The rating on Home, a final score. |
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

- **Button** (`src/components/Button.tsx`): one primary (teal, dark text) per screen; `secondary`
  (`surface`) for the other real choice, `quiet` (text only) for ways out. `IconButton` for icons.
- **Card** (`src/components/Card.tsx`): `panel` fill, no border and no shadow. `ListGroup` and
  `ListRow` for places to go.
- **Icon** (`src/components/Icon.tsx`): line icons drawn in the app, no icon font.
- **CoachBubble** (`src/components/CoachBubble.tsx`): the coach talking. One idea per bubble; tones
  `neutral`, `hint`, `correct`, `incorrect`, `lesson`.
- **Chip** (`src/components/Chip.tsx`): pill; `surface` when off, `accent` with `accentText` when on.
- **Screen, Section, Empty, BoardScreen, Column** (`src/components/Screen.tsx`): the layout of every
  page. `Screen` for pages you read, `BoardScreen` with `Column` for pages you play on. `Empty` says
  what will be there and gives the one button that gets it.
- **MiniBoard, PositionRow, SceneTile**: a real position as a picture, alone, as a list row and as a
  Home tile. `src/lib/scenes` picks the position and the part of the board to show.
- **Stats**: up to three numbers with what they count. **RankClimb**: the rating as a pawn's walk to
  promotion. **Field**: a text box. **TextLink**: a small action beside the main one.
- **Progress and bars**: `border` track, `accent` fill; a grade colour when the bar shows a grade.

## Voice

Direct and specific, like a coach at the board. Say what happened and what to do next
("You left the knight undefended. Check what each move stops guarding."). No exclamation
marks, no scolding, and the word "blunder" only for moves the engine graded as one.

In reviews and puzzles the coach talks to a 400-rated player: pieces by name, the move in notation
only when asking about it, no percentages, one idea per message. The words live in
`src/lib/coach/plain.ts` and only say what the saved analysis or the board can prove.

## Home and the tour

The two showpiece screens, on the plain background. The rocket is drawn in the logo's flat colours, and
on Home its flame runs behind the main card, so the pawn takes off from the player's own board.
Home is the rating, the rocket, one mission card with
the player's own mistake on the board, their last loss, and a `SceneTile` per feature; everything else is in the menu. The tour (`src/app/welcome.tsx`) opens by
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
