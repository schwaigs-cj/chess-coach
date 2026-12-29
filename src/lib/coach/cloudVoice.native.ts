import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { supabase } from '../supabase';

// The natural coach voice on iPhone: the same Google Cloud Text-to-Speech
// lines as the web (see cloudVoice.ts), fetched through the `voice` Supabase
// function, saved as small MP3 files in the app's cache and played with
// expo-audio. Signed-in players only; any failure returns null and the caller
// falls back to the device voice.

let signedIn = false;
/** Set once the server says the cloud voice can't be used, so we stop asking this session. */
let disabled = false;

if (supabase) {
  supabase.auth.getSession().then(({ data }) => (signedIn = !!data.session));
  supabase.auth.onAuthStateChange((_event, session) => {
    signedIn = !!session;
    if (session) disabled = false;
  });
}

export function cloudVoiceReady() {
  return !!supabase && signedIn && !disabled;
}

/** A short, stable file name for a line, so a replay or a later visit reuses the saved audio. */
function fileFor(text: string) {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return new File(Paths.cache, `coach-voice-${h1.toString(36)}${h2.toString(36)}.mp3`);
}

/** The line as a local audio file URI, or null to use the device voice instead. */
export async function fetchCloudSpeech(text: string): Promise<string | null> {
  const file = fileFor(text);
  if (file.exists) return file.uri;
  if (!cloudVoiceReady()) return null;
  try {
    const { data, error } = await supabase!.functions.invoke('voice', { body: { text } });
    if (error || !data?.audio) {
      const status = (error as { context?: { status?: number } } | null)?.context?.status;
      if (status === 401 || status === 429 || status === 503 || status === 404) disabled = true;
      return null;
    }
    await file.write(data.audio, { encoding: 'base64' });
    return file.uri;
  } catch {
    return null;
  }
}

let player: AudioPlayer | null = null;
let modeSet: Promise<void> | null = null;
let finished: (() => void) | null = null;
/** Bumped by every stop, so a line still waiting on the audio setup doesn't start after a stop. */
let generation = 0;

/** Plays through the ring/silent switch, and lowers other apps' audio while the coach talks. */
export function unlockCloudAudio() {
  modeSet ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => undefined);
}

export function stopCloudAudio() {
  generation++;
  finished = null;
  player?.pause();
}

/** Plays a fetched line. Resolves false if playback couldn't start, so the caller can fall back. */
export async function playCloudAudio(uri: string, callbacks: { onStart?: () => void; onDone?: () => void }) {
  const mine = generation;
  try {
    unlockCloudAudio();
    await modeSet;
    if (mine !== generation) return true;
    if (!player) {
      player = createAudioPlayer(null);
      player.addListener('playbackStatusUpdate', (status) => {
        if (status.didJustFinish && finished) {
          const done = finished;
          finished = null;
          done();
        }
      });
    }
    stopCloudAudio();
    player.replace({ uri });
    finished = () => callbacks.onDone?.();
    player.play();
    callbacks.onStart?.();
    return true;
  } catch {
    return false;
  }
}
