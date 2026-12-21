import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { cancelAnalysis } from '../lib/analysis/queue';
import { useAuth } from '../lib/auth';
import { clearAllGameData } from '../lib/gameStore';
import { useCoachVoice } from '../lib/coach/voice';
import { STORAGE_KEYS } from '../lib/settings';
import { supabase } from '../lib/supabase';
import { clearLog } from '../lib/train/log';
import { clearDeck } from '../lib/train/srs';
import { clearProgress } from '../lib/lessons/progress';
import { theme } from '../lib/theme';

/** A button that asks for a second tap before doing something that can't be undone. */
function Confirm({ title, onConfirm }: { title: string; onConfirm: () => void | Promise<void> }) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      title={armed ? 'Tap again to confirm' : title}
      variant="secondary"
      onPress={() => {
        if (!armed) {
          setArmed(true);
          setTimeout(() => setArmed(false), 4000);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
    />
  );
}

export default function SettingsScreen() {
  const { configured, session, signOut } = useAuth();
  const [message, setMessage] = useState<string | null>(null);
  const voice = useCoachVoice();

  async function deleteAccount() {
    const { error } = await supabase!.functions.invoke('delete-account', { body: {} });
    if (error) return setMessage("Your account couldn't be deleted. Try again, or contact support.");
    await signOut();
    setMessage('Your account and everything stored with it have been deleted.');
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        {message && (
          <Text style={styles.message} testID="settings-message">
            {message}
          </Text>
        )}

        <Text style={styles.heading}>Account</Text>
        <View style={styles.card}>
          {session ? (
            <>
              <Text style={styles.body}>Signed in as {session.user.email ?? 'your account'}.</Text>
              <Button title="Sign out" variant="secondary" onPress={signOut} />
              <Confirm title="Delete my account" onConfirm={deleteAccount} />
            </>
          ) : configured ? (
            <>
              <Text style={styles.body}>Sign in to keep your progress across devices and use the AI coach.</Text>
              <Button title="Sign in" onPress={() => router.push('/sign-in')} />
            </>
          ) : (
            <Text style={styles.body}>
              Guest mode: everything is saved on this device only. Accounts aren’t switched on in this build.
            </Text>
          )}
        </View>

        <Text style={styles.heading}>Voice coach</Text>
        <View style={styles.card}>
          <Text style={styles.body}>
            {voice.checked && !voice.available
              ? 'This browser has no built-in speech voice, so the coach is text only here. Safari, Chrome and Edge can speak.'
              : 'The coach reads its notes aloud in game review and lessons, using your device’s own voice. The text always stays on screen.'}
          </Text>
          {voice.available && (
            <Button
              title={voice.enabled ? 'Turn the voice off' : 'Turn the voice on'}
              variant={voice.enabled ? 'secondary' : 'primary'}
              onPress={() => voice.setEnabled(!voice.enabled)}
            />
          )}
        </View>

        <Text style={styles.heading}>Data on this device</Text>
        <View style={styles.card}>
          <Text style={styles.body}>
            Imported games, analyses and training progress are stored on this device.
          </Text>
          <Confirm
            title="Reset training progress"
            onConfirm={async () => {
              await clearDeck();
              await clearLog();
              await clearProgress();
              setMessage('Training progress has been reset.');
            }}
          />
          <Confirm
            title="Delete everything on this device"
            onConfirm={async () => {
              cancelAnalysis();
              await clearAllGameData();
              await AsyncStorage.multiRemove(STORAGE_KEYS);
              setMessage('Everything stored on this device has been deleted.');
            }}
          />
        </View>

        <Text style={styles.heading}>About</Text>
        <View style={styles.card}>
          <Text style={styles.body}>
            Analysis by Stockfish, an open-source chess engine (GPL-3.0). Puzzles from the Lichess puzzle database
            (public domain). Chess pieces by Colin M.L. Burnett. Blunder Buster is not affiliated with Chess.com or
            Lichess.
          </Text>
          <Button title="Privacy" variant="secondary" onPress={() => router.push('/privacy')} />
          <Button title="Stockfish" variant="secondary" onPress={() => Linking.openURL('https://stockfishchess.org')} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 12 },
  heading: { color: theme.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 16, gap: 10 },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  message: { color: theme.accent, fontSize: 15, fontWeight: '700' },
});
