# iPhone app

The iPhone app is the same Expo codebase as the web app. Every screen ships to both.

## How Stockfish runs on iPhone

React Native's JavaScript engine (Hermes) can't run WebAssembly, so the app keeps Stockfish
in a hidden WebView (`src/components/EngineHost.native.tsx`), mounted once in the root
layout. Inside it, each engine the app creates gets its own Web Worker, so game review runs
two engines in parallel on separate threads. Screens still only call `createEngine()`.

- `scripts/copy-engine.mjs` (runs on `npm install`) writes the WebView page with the
  engine script and its 1.8 MB `.wasm` inlined, to
  `src/lib/engine/native/stockfishPage.generated.ts` (git-ignored, about 2.5 MB).
- `src/lib/engine/native/bridge.ts` routes UCI lines between engines and workers. If iOS
  reclaims the WebView, the host reloads it and any search in progress is retried.

The web build is unchanged: Stockfish in a Web Worker served from `public/stockfish/`.

## Run it on a simulator or your phone

Needs a Mac with Xcode.

```bash
npm install
npx expo run:ios            # simulator
npx expo run:ios --device   # a plugged-in iPhone
```

`react-native-webview` has native code, so Expo Go is not enough; `run:ios` makes a
development build.

## TestFlight (no Mac needed)

EAS builds and signs in the cloud. You need an Apple Developer account ($99/year).

1. **Bundle ID.** `app.json` uses `com.schwaigs.blunderbuster`. Change it now if you want
   another; it can't change after the first App Store upload.
2. **Log in and link the project** (one time):
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
3. **Build and upload** in one step (about 20 minutes, in the cloud):
   ```bash
   npm run testflight
   ```
   That's `eas build --platform ios --profile production --auto-submit`. Sign in with your
   Apple ID when asked and let EAS create the certificates and the App Store Connect app.
   Build numbers increase automatically. Commit the `extra.eas.projectId` that `eas init`
   adds to `app.json`.
4. In App Store Connect, add yourself as an internal tester under TestFlight.

Other profiles in `eas.json`: `simulator` (a build for the Xcode simulator) and `preview`
(an ad hoc build for registered devices).

The Supabase URL and publishable key come from the committed `.env`, so builds need no
extra secrets.

## Sign in with Apple

The button appears only on iOS **and** only when the Supabase project has Apple switched on
(the app reads the project's public auth settings). Until then, email codes work as usual.

To switch it on:

1. Apple Developer → Certificates, IDs & Profiles → the app's identifier → enable
   **Sign in with Apple** (EAS does this when it creates the identifier, since `app.json`
   sets `usesAppleSignIn`).
2. Supabase dashboard → Authentication → Sign In / Providers → **Apple** → enable, and add
   `com.schwaigs.blunderbuster` under **Client IDs**. Native sign-in needs no secret key.
3. Reopen the sign-in screen; the Apple button appears. No new build needed.

## Before anyone else gets a build

- **Engine licence.** Stockfish is GPL-3.0 and ships inside the iPhone app. That's covered
  because the app is open source under GPL-3.0; link the source repository in the App Store
  listing or the app's About screen.
- **Privacy.** App Store Connect asks for a privacy policy URL; `docs/privacy-policy.md`
  is the text.
- **Test on a real device.** The engine page was tested in Chromium; WebKit on iPhone uses
  the same web APIs (Workers, blob URLs, WebAssembly) but hasn't been run on a phone yet.
