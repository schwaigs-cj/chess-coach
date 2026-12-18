// Natural coach voice: turns one coach line into speech with Google Cloud
// Text-to-Speech. Runs on Supabase Edge Functions so the Google key never
// reaches the app. Deploy with `supabase functions deploy voice` after setting
// the GOOGLE_TTS_API_KEY secret (and, optionally, GOOGLE_TTS_VOICE).
//
// The app only calls this for signed-in players, and falls back to the
// device's own voice whenever it answers with an error, so a missing key, a
// used-up allowance or an outage never silences the coach.

import { createClient } from 'npm:@supabase/supabase-js@2';

/** Coach lines are short; anything longer isn't one. */
const MAX_CHARS = 600;
/** Spoken lines per player per day. A full game review is roughly 80. */
const DAILY_LINES = 400;
/**
 * Characters the whole app may use per month: just under Google's free
 * allowance for its natural voices (1 million), so the cloud voice switches
 * off for the month before anything is charged.
 */
const MONTHLY_CHARS = 950_000;
/** A Chirp 3 HD stock voice; override with the GOOGLE_TTS_VOICE secret. */
const DEFAULT_VOICE = 'en-US-Chirp3-HD-Charon';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const key = Deno.env.get('GOOGLE_TTS_API_KEY');
  if (!key) return json({ error: 'The natural voice is not set up.', fallback: true }, 503);

  const authorization = request.headers.get('Authorization');
  if (!authorization) return json({ error: 'Sign in to use the natural voice.', fallback: true }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return json({ error: 'Sign in to use the natural voice.', fallback: true }, 401);

  let text = '';
  try {
    text = String((await request.json())?.text ?? '').trim();
  } catch {
    return json({ error: 'The request was not valid JSON.' }, 400);
  }
  if (!text) return json({ error: 'Nothing to say.' }, 400);
  if (text.length > MAX_CHARS) return json({ error: 'That line is too long.' }, 413);

  const { data: allowed, error: capError } = await supabase.rpc('claim_voice_line', {
    chars: text.length,
    daily_lines: DAILY_LINES,
    monthly_chars: MONTHLY_CHARS,
  });
  if (capError) return json({ error: 'The natural voice is unavailable right now.', fallback: true }, 500);
  if (!allowed) return json({ error: 'The natural voice has reached its limit for now.', fallback: true }, 429);

  const name = Deno.env.get('GOOGLE_TTS_VOICE') ?? DEFAULT_VOICE;
  const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: name.split('-').slice(0, 2).join('-'), name },
      audioConfig: { audioEncoding: 'MP3', speakingRate: 1.0 },
    }),
  });
  if (!response.ok) {
    console.error('Google TTS failed:', response.status, (await response.text()).slice(0, 300));
    return json({ error: 'The natural voice is unavailable right now.', fallback: true }, 502);
  }
  const { audioContent } = (await response.json()) as { audioContent?: string };
  if (!audioContent) return json({ error: 'The natural voice returned no audio.', fallback: true }, 502);
  return json({ audio: audioContent, mime: 'audio/mpeg' });
});
