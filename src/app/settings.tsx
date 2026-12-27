import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { BoardPicker } from '../components/BoardPicker';
import { Button } from '../components/Button';
import { Card, ListGroup, ListRow } from '../components/Card';
import { Chip } from '../components/Chip';
import { Screen, Section } from '../components/Screen';
import { TextLink } from '../components/TextLink';
import { Txt } from '../components/Txt';
import { cancelAnalysis } from '../lib/analysis/queue';
import { useAuth } from '../lib/auth';
import { loadBoardColor } from '../lib/boardColor';
import { clearAllGameData } from '../lib/gameStore';
import { useCoachVoice } from '../lib/coach/voice';
import { STORAGE_KEYS } from '../lib/settings';
import { supabase } from '../lib/supabase';
import { clearLog } from '../lib/train/log';
import { clearDeck } from '../lib/train/srs';
import { clearProgress } from '../lib/lessons/progress';
import { space, theme } from '../lib/theme';

/** A row that asks for a second tap before doing something that can't be undone. */
function Confirm({ title, detail, onConfirm }: { title: string; detail: string; onConfirm: () => void | Promise<void> }) {
  const [armed, setArmed] = useState(false);
  return (
    <ListRow
      title={armed ? 'Tap again to confirm' : title}
      detail={armed ? 'This can’t be undone.' : detail}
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
    <Screen>
      {message && (
        <Txt variant="heading" color={theme.accent} testID="settings-message">
          {message}
        </Txt>
      )}

      <Section title="Account" />
      {session ? (
        <>
          <Card>
            <View style={styles.row}>
              <Txt style={styles.fill}>Signed in as {session.user.email ?? 'your account'}</Txt>
              <TextLink title="Sign out" onPress={signOut} />
            </View>
          </Card>
          <ListGroup plain>
            <Confirm title="Delete my account" detail="Your account and everything stored with it" onConfirm={deleteAccount} />
          </ListGroup>
        </>
      ) : configured ? (
        <>
          <Txt color={theme.textDim}>Sign in to keep your progress across devices and use the AI coach.</Txt>
          <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        </>
      ) : (
        <Txt color={theme.textDim}>
          You’re using the app as a guest. Everything is saved on this device only. Accounts aren’t switched on in this build.
        </Txt>
      )}

      <Section
        title="Coach’s voice"
        note={
          voice.checked && !voice.available
            ? 'This browser has no built-in speech voice, so the coach is text only here. Safari, Chrome and Edge can speak.'
            : 'The coach reads its notes aloud in game review and lessons. The words always stay on screen.'
        }
      />
      {voice.available && (
        <View style={styles.chips}>
          <Chip title="On" on={voice.enabled} onPress={() => voice.setEnabled(true)} />
          <Chip title="Off" on={!voice.enabled} onPress={() => voice.setEnabled(false)} />
        </View>
      )}

      <Section title="Board color" note="Used for every board in the app." />
      <BoardPicker />

      <Section title="On this device" />
      <ListGroup plain>
        <Confirm
          title="Reset training progress"
          detail="Lessons, reviews and streak. Your games stay."
          onConfirm={async () => {
            await clearDeck();
            await clearLog();
            await clearProgress();
            setMessage('Training progress has been reset.');
          }}
        />
        <Confirm
          title="Delete everything"
          detail="Games, analyses and training progress"
          onConfirm={async () => {
            cancelAnalysis();
            await clearAllGameData();
            await AsyncStorage.multiRemove(STORAGE_KEYS);
            await loadBoardColor();
            setMessage('Everything stored on this device has been deleted.');
          }}
        />
      </ListGroup>

      <Section title="About" />
      <ListGroup plain>
        <ListRow title="Privacy" onPress={() => router.push('/privacy')} />
        <ListRow title="Stockfish" detail="The open-source engine behind the analysis" onPress={() => Linking.openURL('https://stockfishchess.org')} />
      </ListGroup>
      <Txt variant="small" color={theme.textDim}>
        Stockfish is licensed under GPL-3.0. Puzzles come from the Lichess puzzle database (public domain). Chess pieces by
        Colin M.L. Burnett. Blunder Buster is not affiliated with Chess.com or Lichess.
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  chips: { flexDirection: 'row', gap: space.sm },
});
