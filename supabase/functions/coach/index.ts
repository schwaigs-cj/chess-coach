// AI coach: turns the app's engine analysis into a short, personal note.
// Runs on Supabase Edge Functions (Deno) so the Anthropic key never reaches
// the app. Deploy with `supabase functions deploy coach` after setting the
// ANTHROPIC_API_KEY secret.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAILY_CAP = 20;
const MAX_PAYLOAD_BYTES = 40_000;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SYSTEM = `You are a chess coach writing to one player inside a training app.

The app has already analysed the player's games with Stockfish. You are given that analysis as JSON. Everything you say about their play must come from it: do not invent moves, variations, evaluations or statistics that are not in the data, and do not guess at games you have not been shown. Chess knowledge that is general (principles, what a pattern is called, how to practise it) is yours to add.

Write the way a good human coach talks: direct, specific, encouraging without flattery. Plain text only, no markdown, no headings, no lists. Address the player as "you".`;

const TASKS: Record<string, { instructions: string; effort: 'low' | 'medium' }> = {
  profile: {
    effort: 'medium',
    instructions: `The JSON is this player's weakness profile across their analysed games ("leaks" are ranked by winning chances lost per game) and their rating band.

Write about 150 words: what is really holding them back, why that matters at their level, and the two or three things to do this week. Lead with the single most important point. If the sample is under 20 games, say the picture is still provisional.`,
  },
  move: {
    effort: 'low',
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

  const { data: allowed, error: capError } = await supabase.rpc('claim_coach_use', { daily_cap: DAILY_CAP });
  if (capError) return json({ error: 'The coach is unavailable right now.' }, 500);
  if (!allowed) return json({ error: `You've used today's ${DAILY_CAP} AI coach notes. They reset tomorrow.` }, 429);

  const client = new Anthropic(); // Reads ANTHROPIC_API_KEY from the function's secrets.
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      output_config: { effort: task.effort },
      // If the model declines, the API retries on its default fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: `${task.instructions}\n\n${JSON.stringify(body.payload)}` }],
    });
    if (response.stop_reason === 'refusal') return json({ error: 'The coach could not answer that one.' }, 502);
    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
      .trim();
    if (!text) return json({ error: 'The coach returned an empty answer.' }, 502);
    return json({ text });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'The coach is busy. Try again in a minute.' }, 429);
    if (error instanceof Anthropic.AuthenticationError) return json({ error: 'The coach is not set up correctly.' }, 500);
    if (error instanceof Anthropic.APIError) return json({ error: 'The coach is unavailable right now.' }, 502);
    throw error;
  }
});
