import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button } from '../components/Button';
import { useAuth } from '../lib/auth';
import { isRated, loadPlacement, margin, MIN_GAMES, type Placement } from '../lib/placement';
import { theme } from '../lib/theme';

export default function Home() {
  const { configured, session, signOut } = useAuth();
  const [placement, setPlacement] = useState<Placement | null>(null);

  // Reload whenever the screen comes back into view, e.g. after a placement game.
  useFocusEffect(
    useCallback(() => {
      loadPlacement().then(setPlacement);
    }, []),
  );

  const rated = placement !== null && isRated(placement);
  const inProgress = placement !== null && !rated;

  return (
    <View style={styles.screen}>
      <View style={styles.column}>
        <Text style={styles.title}>Your AI chess coach</Text>
        {rated ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Estimated rating</Text>
            <Text style={styles.rating} testID="home-rating">
              {placement.estimate}
            </Text>
            <Text style={styles.cardLabel}>
              ± {margin(placement)} · from {placement.games.length} games
            </Text>
          </View>
        ) : (
          <Text style={styles.body}>
            Play a few games to find your level, then get a study plan built from your own mistakes.
          </Text>
        )}
        <Button
          title={
            rated
              ? 'Review your placement'
              : inProgress
                ? `Continue placement (game ${placement.games.length + 1} of ${MIN_GAMES})`
                : 'Find your level'
          }
          variant={rated ? 'secondary' : 'primary'}
          onPress={() => router.push('/placement')}
        />
        <Button title="Play the bot" variant={rated ? 'primary' : 'secondary'} onPress={() => router.push('/play')} />
        {session ? (
          <>
            <Text style={styles.note}>Signed in as {session.user.email ?? 'your account'}</Text>
            <Button title="Sign out" variant="secondary" onPress={signOut} />
          </>
        ) : configured ? (
          <Button title="Sign in" variant="secondary" onPress={() => router.push('/sign-in')} />
        ) : (
          <Text style={styles.note}>Guest mode: your progress is saved in this browser only.</Text>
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
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 20, alignItems: 'center', gap: 2 },
  cardLabel: { color: theme.textDim, fontSize: 14 },
  rating: { color: theme.text, fontSize: 52, fontWeight: '800' },
  note: { color: theme.textDim, fontSize: 14, textAlign: 'center' },
});
