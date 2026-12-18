// AI coach: turns the app's engine analysis into personal coaching.
// Runs on Supabase Edge Functions (Deno) so the Anthropic key never reaches
// the app. Deploy with `supabase functions deploy coach` after setting the
// ANTHROPIC_API_KEY secret.
//
// Two jobs, priced very differently:
//   profile – a deep analysis of the player's tendencies. Strongest model,
//             saved to their account, refreshed only after a batch of new
//             games. A few requests a month per player.
//   move    – a short note on one mistake. Small, fast model; these are the
//             everyday requests, counted against the daily cap.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAILY_CAP = 20;
// Deep-analysis rules. Keep in step with src/lib/coach/refresh.ts.
const MIN_GAMES = 10;
const REFRESH_GAMES = 25;
const REFRESH_DAYS = 7;
const MAX_PAYLOAD_BYTES = 40_000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM = `You are a chess coach writing to one player inside a training app.

The app has already analysed the player's games with Stockfish. You are given that analysis as JSON. Everything you say about their play must come from it: do not invent moves, variations, evaluations or statistics that are not in the data, and do not guess at games you have not been shown. Chess knowledge that is general (principles, what a pattern is called, how to practise it) is yours to add.

Write the way a good human coach talks: direct, specific, encouraging without flattery. Plain text only, no markdown, no headings, no lists. Address the player as "you".`;

type Task = { model: string; effort: 'low' | 'medium' | 'high'; fallback: boolean; instructions: string };

const TASKS: Record<string, Task> = {
  profile: {
    model: 'claude-opus-5-5',
    effort: 'high',
    fallback: true,
    instructions: `The JSON is this player's weakness profile across their analysed games ("leaks" are ranked by winning chances lost per game) and their rating band.

This is the one deep look the player gets until they have played another ${REFRESH_GAMES} games, so make it count. Write 250 to 350 words in short paragraphs:
- what is really holding them back, leading with the single most important point, and how the leaks connect (for example time trouble causing the hung pieces) where the numbers support it;
- why that matters at their level;
- what they already do well, briefly and only if the data shows it;
- the two or three things to work on over the coming weeks, in priority order.
If the sample is under 20 games, say the picture is still provisional.`,
  },
  move: {
    model: 'claude-haiku-5-5',
    effort: 'low',
    // Haiku has no server-side fallback; a declined note is reported as such.
    fallback: false,
    instructions: `The JSON describes one mistake from the player's own game: the position (FEN), the move they played, the engine's preferred move, the reply that punishes the mistake, and how the app labelled it.

In about 70 words, explain what was wrong with the move, what the better move does, and the one question they could have asked themselves at the board to find it.`,
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization) return json({ error: 'Sign in to use the AI coach.' }, 401);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return json({ error: 'Sign in to use the AI coach.' }, 401);

  const raw = await request.text();
  if (raw.length > MAX_PAYLOAD_BYTES) return json({ error: 'That request is too large.' }, 413);
  let body: { kind?: string; payload?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'The request was not valid JSON.' }, 400);
  }
  const task = body.kind ? TASKS[body.kind] : undefined;
  if (!task || body.payload === undefined) return json({ error: 'Unknown coach request.' }, 400);

  // The deep analysis is served from the saved copy unless a refresh is due.
  let games = 0;
  if (body.kind === 'profile') {
    games = Number((body.payload as { profile?: { games?: unknown } })?.profile?.games);
    if (!Number.isInteger(games) || games < MIN_GAMES) {
      return json({ error: `The deep analysis needs at least ${MIN_GAMES} analysed games.` }, 400);
    }
    const { data: saved } = await supabase.from('coach_analysis').select('note, games, created_at').maybeSingle();
    if (saved) {
      const ageDays = (Date.now() - new Date(saved.created_at).getTime()) / 86_400_000;
      const due = games - saved.games >= REFRESH_GAMES && ageDays >= REFRESH_DAYS;
      if (!due) return json({ text: saved.note, games: saved.games, createdAt: saved.created_at });
    }
  }

  const { data: allowed, error: capError } = await supabase.rpc('claim_coach_use', { daily_cap: DAILY_CAP });
  if (capError) return json({ error: 'The coach is unavailable right now.' }, 500);
  if (!allowed) return json({ error: `You've used today's ${DAILY_CAP} AI coach notes. They reset tomorrow.` }, 429);

  const client = new Anthropic(); // Reads ANTHROPIC_API_KEY from the function's secrets.
  try {
    const response = await client.beta.messages.create({
      model: task.model,
      // Thinking is always on and counts against this; 4000 could cut a
      // high-effort profile note off before any text was written.
      max_tokens: 16000,
      output_config: { effort: task.effort },
      // If the model declines, the API retries on its default fallback model.
      ...(task.fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      system: SYSTEM,
      messages: [{ role: 'user', content: `${task.instructions}\n\n${JSON.stringify(body.payload)}` }],
    });
    if (response.stop_reason === 'refusal') return json({ error: 'The coach could not answer that one.' }, 502);
    if (response.stop_reason === 'max_tokens') return json({ error: 'The coach ran out of room. Try again.' }, 502);
    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
      .trim();
    if (!text) return json({ error: 'The coach returned an empty answer.' }, 502);
    if (body.kind !== 'profile') return json({ text });

    // Save with the service role: players can read their analysis, not write it.
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const createdAt = new Date().toISOString();
    const { error: saveError } = await admin
      .from('coach_analysis')
      .upsert({ user_id: auth.user.id, note: text, games, model: task.model, created_at: createdAt });
    if (saveError) console.error('Could not save the coach analysis:', saveError.message);
    return json({ text, games, createdAt });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'The coach is busy. Try again in a minute.' }, 429);
    if (error instanceof Anthropic.AuthenticationError) return json({ error: 'The coach is not set up correctly.' }, 500);
    if (error instanceof Anthropic.APIError) return json({ error: 'The coach is unavailable right now.' }, 502);
    throw error;
  }
});
