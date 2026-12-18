# Chess Coach

An AI-guided chess coach for iPhone and web: play a bot to find your level, link your
Chess.com or Lichess account, get every game reviewed, and train the openings and
mistakes that are costing you rating points.

One Expo (React Native) codebase ships to both iPhone and web.

## Run it

```bash
npm install
npm run web   # browser
npm run ios   # iPhone simulator
```

Accounts are optional during development. To enable sign-in, copy `.env.example` to
`.env.local`, fill in a Supabase project's URL and anon key, and apply
`supabase/migrations/`.

## Deploy (web)

`.github/workflows/deploy-web.yml` builds the web app and publishes it to GitHub Pages on
every push to `main`, at `https://<owner>.github.io/chess-coach/`. One-time setup: in the
repo's **Settings > Pages**, set **Source** to **GitHub Actions**. Add
`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as repository secrets to
turn on sign-in in the deployed site.

To build locally under the same subpath: `WEB_BASE_URL=/chess-coach npx expo export -p web`.

## Layout

- `src/app/` – screens (Expo Router)
- `src/components/` – chessboard, pieces, buttons
- `src/lib/engine/` – the engine interface; everything that needs a move or an
  evaluation goes through `createEngine()`
- `src/lib/supabase.ts`, `src/lib/auth.tsx` – accounts
- `supabase/migrations/` – database schema with per-user row-level security

## Roadmap

1. **Foundation** – app shell, playable board, sign-in, schema *(this commit)*
2. **Placement** – adaptive-strength bot games producing an estimated rating
3. **Import** – pull game history from Chess.com and Lichess by username
4. **Review** – Stockfish analysis of every game, move classification, review screen
5. **Weakness profile** – patterns across games, explained by the AI coach
6. **Study plan** – opening trainer with spaced repetition, puzzles from your own blunders
7. **Ship** – TestFlight, web deploy, account deletion, privacy policy, usage caps

## Open decision

Stockfish is GPL-licensed. Before anyone else gets a build, either open-source the app
(engine stays on-device) or keep it closed and run the engine on a server. The engine
interface exists so that either choice is a local swap.
