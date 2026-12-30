# Blunder Buster privacy policy (draft)

This is a draft that matches what the app does today. Have it reviewed, and add a contact
address and an effective date, before the app is offered to the public. The same text is
shown in the app under Settings → Privacy (`src/app/privacy.tsx`) and on the website
(`site/privacy/index.html`); keep the three in step.

**What stays on your device.** Games you import, their analysis, your placement games,
training progress and settings are stored on your device. Game analysis runs on your device
too. In guest mode nothing else is kept anywhere.

**What we store if you sign in.** Your email address (or the identifier from Sign in with Apple or Google), a display
name, your estimated rating, the usernames of the accounts you link, and your games, so they
follow you across devices. This is held by our database provider, Supabase.

**Signing in with Google.** If you choose Continue with Google, we receive your name, email
address and profile picture from Google, and use them only to create and identify your
account. We do not access any other Google data.

**Chess.com and Lichess.** When you link an account, and when you open the app after that,
it asks those sites for the public games and ratings of the username you typed. It never asks
for or sees your password there. Puzzles are fetched from Lichess.

**The AI coach.** If you ask the AI coach for a note, the statistics or the position it is
commenting on are sent to Anthropic to write the reply. Your email and name are not included.
The coach's deep analysis of your play is saved with your account so it does not have to be
written again each time.

**What we do not do.** No advertising, no selling of data, no tracking across other apps or
sites.

**Deleting your data.** Settings has a button that deletes everything on the device, and one
that deletes your account together with everything stored with it.
