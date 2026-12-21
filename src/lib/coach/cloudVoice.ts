import { supabase } from '../supabase';

// The natural coach voice on the web: Google Cloud Text-to-Speech, reached
// through the `voice` Supabase function so the key stays on the server. Only
// signed-in players use it. Any failure (not set up, limit reached, offline)
// returns null and the caller falls back to the device's own voice; failures
// that won't fix themselves switch the cloud voice off for the visit.

let signedIn = false;
/** Set once the server says the cloud voice can't be used, so we stop asking. */
let disabled = false;

if (supabase && typeof window !== 'undefined') {
  supabase.auth.getSession().then(({ data }) => (signedIn = !!data.session));
  supabase.auth.onAuthStateChange((_event, session) => (signedIn = !!session));
}

/** Whether to try the natural voice for the next line. */
export function cloudVoiceReady() {
  return !!supabase && signedIn && !disabled && typeof Audio !== 'undefined';
}

/** Spoken lines already fetched this visit, so replaying costs nothing. */
const cache = new Map<string, string>();

/** The line as a playable audio URL, or null to use the device voice instead. */
export async function fetchCloudSpeech(text: string): Promise<string | null> {
  const hit = cache.get(text);
  if (hit) return hit;
  if (!cloudVoiceReady()) return null;
  try {
    const { data, error } = await supabase!.functions.invoke('voice', { body: { text } });
    if (error || !data?.audio) {
      // Not set up, not signed in, or out of allowance: none of these change mid-visit.
      const status = (error as { context?: { status?: number } } | null)?.context?.status;
      if (status === 401 || status === 429 || status === 503 || status === 404) disabled = true;
      return null;
    }
    const url = `data:${data.mime ?? 'audio/mpeg'};base64,${data.audio}`;
    cache.set(text, url);
    return url;
  } catch {
    return null;
  }
}

/**
 * One audio element for the whole visit. Safari only lets an element play
 * sound after it has been started inside a tap; once it has, later lines can
 * play through it from timers too.
 */
let player: HTMLAudioElement | null = null;

/** A few milliseconds of silence, as a WAV data URL, for unlocking audio inside a tap. */
function silence() {
  const samples = 800;
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, samples * 2, true);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/** Call inside a tap: lets later lines play without one. */
export function unlockCloudAudio() {
  if (typeof Audio === 'undefined') return;
  player ??= new Audio();
  if (!player.src || player.paused) {
    player.src = silence();
    player.play().catch(() => undefined);
  }
}

export function stopCloudAudio() {
  if (!player) return;
  player.onended = null;
  player.onerror = null;
  player.pause();
}

/** Plays a fetched line. Resolves false if the browser refused, so the caller can fall back. */
export async function playCloudAudio(url: string, callbacks: { onStart?: () => void; onDone?: () => void }) {
  player ??= new Audio();
  stopCloudAudio();
  player.src = url;
  player.onended = () => callbacks.onDone?.();
  player.onerror = () => callbacks.onDone?.();
  try {
    await player.play();
    callbacks.onStart?.();
    return true;
  } catch {
    return false;
  }
}
