import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { loadSettings, updateSettings } from '../settings';

// The review coach's voice. It is the device's own text-to-speech voice
// (expo-speech on iPhone, the browser's speech synthesis on the web): no
// recorded or cloned voices. The words come from script.ts, and the same text
// is always on screen, so muting the voice loses nothing.

/** Whether this device can speak at all. */
export function voiceAvailable() {
  if (Platform.OS !== 'web') return true;
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let preferredVoice: string | undefined;
let voicePicked: Promise<void> | null = null;

/** Picks an enhanced-quality system voice in the device's language, if there is one. */
function pickVoice() {
  voicePicked ??= Speech.getAvailableVoicesAsync()
    .then((voices) => {
      const lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      const base = lang.split('-')[0];
      const fits = voices.filter((v) => v.language?.toLowerCase().startsWith(base));
      const enhanced = fits.find((v) => v.quality === Speech.VoiceQuality.Enhanced);
      preferredVoice = (enhanced ?? undefined)?.identifier;
    })
    .catch(() => undefined);
  return voicePicked;
}

/** Stops whatever the coach is saying. */
export function stopSpeaking() {
  if (!voiceAvailable()) return;
  Speech.stop().catch(() => undefined);
}

/** Says one line, cutting off anything still being said. */
export function speak(text: string, callbacks: { onStart?: () => void; onDone?: () => void } = {}) {
  if (!voiceAvailable() || !text) return;
  Speech.stop().catch(() => undefined);
  Speech.speak(text, {
    voice: preferredVoice,
    rate: Platform.OS === 'ios' ? 0.52 : 1,
    onStart: callbacks.onStart,
    onDone: callbacks.onDone,
    onStopped: callbacks.onDone,
    onError: callbacks.onDone,
  });
}

/**
 * The coach's voice for one screen: whether it is on (remembered between
 * visits), what it is saying, and controls to say a line, replay it and stop.
 */
export function useCoachVoice() {
  const available = voiceAvailable();
  const [enabled, setEnabledState] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const last = useRef('');

  useEffect(() => {
    let live = true;
    loadSettings().then((s) => live && setEnabledState(available && s.coachVoice));
    if (available) pickVoice();
    return () => {
      live = false;
      stopSpeaking();
    };
  }, [available]);

  const sayNow = useCallback((text: string) => {
    last.current = text;
    speak(text, { onStart: () => setSpeaking(true), onDone: () => setSpeaking(false) });
  }, []);

  /** Speaks if the voice is on; always remembers the line for Replay. */
  const say = useCallback(
    (text: string) => {
      last.current = text;
      if (enabled) sayNow(text);
    },
    [enabled, sayNow],
  );

  const setEnabled = useCallback(
    (on: boolean) => {
      setEnabledState(on);
      updateSettings({ coachVoice: on });
      // Turning it on speaks the current line: the screen calls `say` again
      // once `enabled` changes.
      if (!on) {
        stopSpeaking();
        setSpeaking(false);
      }
    },
    [],
  );

  const replay = useCallback(() => {
    if (last.current) sayNow(last.current);
  }, [sayNow]);

  const stop = useCallback(() => {
    stopSpeaking();
    setSpeaking(false);
  }, []);

  return { available, enabled, setEnabled, speaking, say, replay, stop };
}
