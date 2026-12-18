import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { loadSettings, updateSettings } from '../settings';
import { cloudVoiceReady, fetchCloudSpeech, playCloudAudio, stopCloudAudio, unlockCloudAudio } from './cloudVoice';

// The coach's voice. On the web, signed-in players hear a natural cloud voice
// (Google Cloud Text-to-Speech, see cloudVoice.ts) when it is set up; everyone
// else, and everyone whenever that fails, hears the device's own text-to-speech
// voice (expo-speech on iPhone, the browser's speech synthesis on the web). All
// are stock voices: nothing recorded or cloned. The words come from script.ts, and the same text is always on
// screen, so muting the voice loses nothing.
//
// Two browser rules shape this file:
// - Safari (and Chrome without a prior tap) only lets a page speak after the
//   user has tapped, and only if the first `speak` happens inside that tap.
//   So turning the voice on speaks straight away, synchronously.
// - Some browsers have the speech API but no voices installed. Those count as
//   "no voice" so the screen can say so instead of showing a dead button.

const onWeb = Platform.OS === 'web';
const webSynth = () => (typeof window !== 'undefined' ? window.speechSynthesis : undefined);

/** Whether this device has a speech engine at all. */
export function voiceAvailable() {
  return onWeb ? !!webSynth() : true;
}

/** Browser voices, waiting briefly for the list to load (it arrives late in Chrome). */
function webVoices(timeoutMs = 1500): Promise<SpeechSynthesisVoice[]> {
  const synth = webSynth();
  if (!synth) return Promise.resolve([]);
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener?.('voiceschanged', done, { once: true });
    setTimeout(done, timeoutMs);
  });
}

/** Better-sounding voices first: network and "natural" voices beat the basic ones. */
const WEB_VOICE_RANK = [/natural/i, /neural/i, /premium/i, /enhanced/i, /google/i, /samantha/i, /daniel/i, /karen/i];

let webVoice: SpeechSynthesisVoice | undefined;
let nativeVoice: string | undefined;
let voiceCheck: Promise<boolean> | null = null;

/** Picks the best voice in the device's language. Resolves false when there is none. */
function checkVoices(): Promise<boolean> {
  voiceCheck ??= (async () => {
    const lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
    const base = lang.split('-')[0].toLowerCase();
    if (onWeb) {
      const voices = await webVoices();
      const fits = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
      const pool = fits.length ? fits : voices;
      const rank = (v: SpeechSynthesisVoice) => {
        const i = WEB_VOICE_RANK.findIndex((re) => re.test(v.name));
        return i === -1 ? WEB_VOICE_RANK.length : i;
      };
      webVoice = [...pool].sort((a, b) => rank(a) - rank(b) || Number(b.default) - Number(a.default))[0];
      return voices.length > 0;
    }
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      const fits = voices.filter((v) => v.language?.toLowerCase().startsWith(base));
      nativeVoice = fits.find((v) => v.quality === Speech.VoiceQuality.Enhanced)?.identifier;
    } catch {
      // The system default voice is still there.
    }
    return true;
  })();
  return voiceCheck;
}

/** Bumped by every speak and stop, so a cloud line that arrives late is dropped. */
let turn = 0;

/** Stops whatever the coach is saying. */
export function stopSpeaking() {
  turn++;
  if (onWeb) {
    webSynth()?.cancel();
    stopCloudAudio();
  } else Speech.stop().catch(() => undefined);
}

/**
 * Call inside a tap: unlocks both the cloud voice's audio and the browser's
 * speech engine, so lines spoken later from timers are allowed to play.
 */
export function unlockVoice() {
  if (!onWeb) return;
  unlockCloudAudio();
  const synth = webSynth();
  if (synth && !synth.speaking) synth.speak(new SpeechSynthesisUtterance(''));
}

type Callbacks = { onStart?: () => void; onDone?: () => void };

/** Says one line now, cutting off anything still being said. */
export function speak(text: string, callbacks: Callbacks = {}) {
  if (!text) return;
  stopSpeaking();
  const mine = turn;
  if (onWeb && cloudVoiceReady()) {
    fetchCloudSpeech(text).then(async (url) => {
      if (mine !== turn) return;
      if (url && (await playCloudAudio(url, callbacks))) return;
      if (mine === turn) speakWithDevice(text, callbacks);
    });
    return;
  }
  speakWithDevice(text, callbacks);
}

/** The device's own voice. Safe to call inside a tap. */
function speakWithDevice(text: string, callbacks: Callbacks) {
  if (!voiceAvailable()) return;
  if (onWeb) {
    const synth = webSynth()!;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    if (webVoice) {
      utterance.voice = webVoice;
      utterance.lang = webVoice.lang;
    }
    utterance.onstart = () => callbacks.onStart?.();
    utterance.onend = () => callbacks.onDone?.();
    utterance.onerror = () => callbacks.onDone?.();
    synth.speak(utterance);
    return;
  }
  Speech.stop().catch(() => undefined);
  Speech.speak(text, {
    voice: nativeVoice,
    // 1.0 is the system's normal speaking rate.
    rate: 1,
    // Its own audio session, so the coach is heard even with the ring/silent
    // switch on silent, and other audio ducks while it talks.
    useApplicationAudioSession: false,
    onStart: callbacks.onStart,
    onDone: callbacks.onDone,
    onStopped: callbacks.onDone,
    onError: callbacks.onDone,
  });
}

/** A short pause before speaking, so stepping quickly through moves doesn't start every line. */
const SETTLE_MS = 350;

/**
 * The coach's voice for one screen: whether it is on (remembered between
 * visits), what it is saying, and controls to say a line, replay it and stop.
 *
 * `available` is false while the device's voices are being checked and when
 * there are none, so screens can show "no voice here" instead of a dead button.
 */
export function useCoachVoice() {
  const [available, setAvailable] = useState(false);
  /** True once the voice check has finished, available or not. */
  const [checked, setChecked] = useState(!voiceAvailable());
  const [enabled, setEnabledState] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  /** The latest line, for Replay and for speaking as soon as the voice is turned on. */
  const last = useRef('');
  /** The line being spoken right now, so the same line isn't restarted. */
  const current = useRef('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let live = true;
    if (voiceAvailable()) {
      Promise.all([checkVoices(), loadSettings()]).then(([hasVoice, s]) => {
        if (!live) return;
        setAvailable(hasVoice);
        setChecked(true);
        setEnabledState(hasVoice && s.coachVoice);
      });
    }
    return () => {
      live = false;
      if (timer.current) clearTimeout(timer.current);
      stopSpeaking();
    };
  }, []);

  const sayNow = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    current.current = text;
    speak(text, {
      onStart: () => setSpeaking(true),
      onDone: () => {
        if (current.current === text) current.current = '';
        setSpeaking(false);
      },
    });
  }, []);

  /**
   * The screen's current line. Spoken after a short pause if the voice is on;
   * a different line cuts the old one off straight away.
   */
  const say = useCallback(
    (text: string) => {
      last.current = text;
      if (!enabled || text === current.current) return;
      if (timer.current) clearTimeout(timer.current);
      if (current.current) {
        stopSpeaking();
        current.current = '';
      }
      timer.current = setTimeout(() => sayNow(text), SETTLE_MS);
    },
    [enabled, sayNow],
  );

  const setEnabled = useCallback(
    (on: boolean) => {
      setEnabledState(on);
      updateSettings({ coachVoice: on });
      if (on) {
        // Inside the tap, which is what lets Safari play sound at all.
        unlockVoice();
        sayNow(last.current || 'Coach voice on.');
      } else {
        if (timer.current) clearTimeout(timer.current);
        current.current = '';
        stopSpeaking();
        setSpeaking(false);
      }
    },
    [sayNow],
  );

  const replay = useCallback(() => {
    unlockVoice();
    if (last.current) sayNow(last.current);
  }, [sayNow]);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    current.current = '';
    stopSpeaking();
    setSpeaking(false);
  }, []);

  return { available, checked, enabled, setEnabled, speaking, say, replay, stop };
}
