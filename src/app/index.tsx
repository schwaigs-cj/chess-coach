import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { useAuth } from '../lib/auth';
import { theme } from '../lib/theme';

export default function Home() {
  const { configured, session, signOut } = useAuth();
  return (
    <View style={styles.screen}>
      <View style={styles.column}>
        <Text style={styles.title}>Your AI chess coach</Text>
        <Text style={styles.body}>
          Play a few games to find your level, then get a study plan built from your own mistakes.
        </Text>
        <Button title="Play the bot" onPress={() => router.push('/play')} />
        {session ? (
          <>
            <Text style={styles.note}>Signed in as {session.user.email ?? 'your account'}</Text>
            <Button title="Sign out" variant="secondary" onPress={signOut} />
          </>
        ) : configured ? (
          <Button title="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
        ) : (
          <Text style={styles.note}>Guest mode: accounts aren't set up yet, so games aren't saved.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 440, gap: 16, marginTop: 32 },
  title: { color: theme.text, fontSize: 30, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 17, lineHeight: 24, marginBottom: 8 },
  note: { color: theme.textDim, fontSize: 14, textAlign: 'center' },
});
