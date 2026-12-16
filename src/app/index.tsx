import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button } from '../components/Button';
import { useAuth } from '../lib/auth';
import { loadAccounts, SOURCE_NAME, type LinkedAccount } from '../lib/import';
import { isRated, loadPlacement, margin, MIN_GAMES, type Placement } from '../lib/placement';
import { theme } from '../lib/theme';

export default function Home() {
  const { configured, session, signOut } = useAuth();
  const [placement, setPlacement] = useState<Placement | null>(null);

  // Reload whenever the screen comes back into view, e.g. after a placement game.
  useFocusEffect(
    useCallback(() => {
      loadPlacement().then(setPlacement);
      loadAccounts().then((a) => setAccounts(Object.values(a)));
    }, []),
  );

  const [accounts, setAccounts] = useState<LinkedAccount[]>([]);
  const gameCount = accounts.reduce((n, a) => n + a.gameCount, 0);

  const rated = placement !== null && isRated(placement);
  const inProgress = placement !== null && !rated;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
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
        {accounts.map((account) => (
          <View key={account.source} style={styles.account}>
            <Text style={styles.accountName}>
              {SOURCE_NAME[account.source]} · {account.username}
            </Text>
            <Text style={styles.cardLabel}>
              {Object.entries(account.ratings)
                .map(([timeClass, rating]) => `${timeClass} ${rating}`)
                .join(' · ') || 'No rated games yet'}
            </Text>
          </View>
        ))}
        {accounts.length > 0 && (
          <Button title={`Your games (${gameCount})`} variant="secondary" onPress={() => router.push('/games')} />
        )}
        <Button
          title={accounts.length > 0 ? 'Manage linked accounts' : 'Link Chess.com or Lichess'}
          variant="secondary"
          onPress={() => router.push('/accounts')}
        />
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 440, gap: 16, marginTop: 32 },
  title: { color: theme.text, fontSize: 30, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 17, lineHeight: 24, marginBottom: 8 },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 20, alignItems: 'center', gap: 2 },
  cardLabel: { color: theme.textDim, fontSize: 14 },
  rating: { color: theme.text, fontSize: 52, fontWeight: '800' },
  account: { backgroundColor: theme.panel, borderRadius: 12, padding: 14, gap: 2 },
  accountName: { color: theme.text, fontSize: 15, fontWeight: '700' },
  note: { color: theme.textDim, fontSize: 14, textAlign: 'center' },
});
