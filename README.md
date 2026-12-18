# Blunder Buster

An AI-guided chess coach for iPhone and web: play a bot to find your level, link your
Chess.com or Lichess account, get every game reviewed, and train the openings and
mistakes that are costing you rating points.

One Expo (React Native) codebase ships to both iPhone and web. The web app is the
finished target today; the iPhone build runs the same screens but has not been tested yet
(see below).

## Run it

```bash
npm install
npm run web        # browser
npm test           # unit tests (analysis, coach logic, opening and endgame libraries)
npm run typecheck
```

`npm install` also copies the Stockfish engine into `public/stockfish/`.

## What it does

- **Placement** – three to five games against an adaptive bot give an estimated rating.
- **Play** – bot from 400 to 2800, standard time controls, premoves, right-click arrows.
- **Import** – games and ratings from Chess.com and Lichess by username (both are public
  APIs; no password involved).
- **Review** – every game analysed by Stockfish on the device: evaluation bar and graph,
  accuracy, each move graded, mistakes labelled (hung piece, fork, missed mate…) with the
  better move shown on the board. No daily limit.
- **Insights** – patterns across all analysed games, ranked by how many winning chances
  they cost: tactical leaks, time trouble, rushed moves, weak openings, conversion, tilt.
- **Study plan** – weekly time split by rating band and adjusted to the player's own leaks.
  The reasoning is in [docs/coaching-strategy.md](docs/coaching-strategy.md).
- **Trainers** – your own mistakes as puzzles, themed puzzles from Lichess, an opening
  library with learn and from-memory modes, endgame drills against the engine. All use
  spaced repetition.
- **AI coach** (optional) – a Claude-written note on the profile or on a single mistake,
  through a server function so the API key stays off the device.

## Deploy (web)

`.github/workflows/deploy-web.yml` publishes to GitHub Pages on every push to `main`:

- `/` – the homepage, and `/privacy/` – the privacy policy. Plain HTML in `site/`.
- `/app/` – the app itself.

Until a custom domain is set, all of that sits under `https://<owner>.github.io/chess-coach/`.
One-time setup: in the repo's **Settings > Pages**, set **Source** to **GitHub Actions**. Add
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as repository secrets to
turn on sign-in in the deployed site.

With a custom domain: enter it under **Settings > Pages > Custom domain**, then add a
repository variable `CUSTOM_DOMAIN` (any value) under **Settings > Secrets and variables >
Actions > Variables**, so paths start at the domain's root. In Supabase, the **Site URL**
and **Redirect URLs** must include the app's address, ending in `/app/`.

To build locally the same way: `WEB_BASE_URL=/chess-coach/app npx expo export -p web --output-dir dist/app && cp -r site/. dist/`.

## Layout

- `src/app/` – screens (Expo Router)
- `src/components/` – chessboard, puzzle board, bot game, graphs
- `src/lib/engine/` – the engine interface; everything that needs a move or an
  evaluation goes through `createEngine()`
- `src/lib/analysis/` – game analysis, move grading, the background analysis queue
- `src/lib/coach/` – rating bands, weakness profile, advice, study plan
- `src/lib/openings/`, `src/lib/endgames.ts` – training content, validated by the tests
- `src/lib/train/` – spaced repetition, training log, Lichess puzzles
- `supabase/` – database schema (row-level security) and server functions

## Accounts and the AI coach

The app is connected to the `blunder-buster` Supabase project through the two public values
in `.env`, so sign-in works from a fresh clone. The database scripts in `supabase/migrations/`
are applied there, and the `coach` and `delete-account` functions are deployed with the
Anthropic key stored as a function secret. Sign-in and the coach have not been tried with a
real account yet.

To use a different project: apply the migrations, put its URL and publishable key in
`.env.local`, enable email sign-in (and Sign in with Apple for iPhone), then:

- In **Authentication → Emails**, edit both the **Confirm signup** and **Magic link**
  templates so they show the code, for example `<p>Your code: {{ .Token }}</p>`. The app
  signs in with a typed code; Supabase's default templates only send a link, so a new
  player gets an email they can't use.

```bash
npx supabase secrets set ANTHROPIC_API_KEY=YOUR_KEY --project-ref YOUR_PROJECT_REF
npx supabase functions deploy coach delete-account --project-ref YOUR_PROJECT_REF
```

The coach does two jobs on two models, to keep the bill small:

- **Deep analysis** of a player's tendencies – `claude-opus-5-5`. Needs 10 analysed games,
  is saved to the player's account, and can be refreshed only after 25 more analysed games
  and a week. A few requests a month per player.
- **Notes on single mistakes** – `claude-haiku-5-5`, capped at 20 per user per day.

The models, the cap and the refresh rules are constants at the top of
`supabase/functions/coach/index.ts` (the refresh rules are mirrored in
`src/lib/coach/refresh.ts`).

## iPhone

On a Mac with Xcode and an iOS simulator installed:

```bash
npm install
npx expo run:ios
```

Known gaps on iPhone: deep analysis needs Stockfish, which so far only the web build
loads, so review, insights and own-mistake puzzles wait on a native engine; the bot falls
back to a simple built-in engine; games are kept in simple storage rather than a database.
Set `ios.bundleIdentifier` in `app.json` before a TestFlight build.

## License

GPL-3.0-or-later (see `LICENSE`). The app bundles Stockfish, which is GPL-licensed, so the
app's source is published under the same terms and the engine runs on the player's device.

## Credits

Stockfish (GPL-3.0) · Lichess puzzle database (CC0) · chess pieces by Colin M.L. Burnett
(see `assets/pieces/LICENSE.md`) · chess.js.
