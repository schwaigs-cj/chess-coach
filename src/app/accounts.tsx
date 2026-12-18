import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import {
  loadAccounts,
  SOURCE_NAME,
  syncAccount,
  unlinkAccount,
  type LinkedAccount,
  type Source,
} from '../lib/import';
import { useAuth } from '../lib/auth';
import { getAllGames, putGames } from '../lib/gameStore';
import { levelOf } from '../lib/coach/level';
import { fetchBackedUpGames } from '../lib/sync';
import { theme } from '../lib/theme';

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1);

function AccountCard({ source, initial }: { source: Source; initial?: LinkedAccount }) {
  const [account, setAccount] = useState(initial);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [levelNote, setLevelNote] = useState<string | null>(null);

  async function sync(name: string) {
    setBusy(true);
    setError(null);
    try {
      const { account: updated, added } = await syncAccount(source, name, setMessage);
      setAccount(updated);
      setMessage(added === 0 ? 'Up to date. No new games.' : `Imported ${added} new games.`);
      const level = levelOf(Object.values(await loadAccounts()), null, await getAllGames());
      setLevelNote(level ? `Your level is set at ${level.rating} from your ${level.source} rating. No placement games needed.` : null);
    } catch (e) {
      setMessage(null);
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    await unlinkAccount(source);
    setAccount(undefined);
    setMessage(null);
    setBusy(false);
  }

  const ratings = account ? Object.entries(account.ratings) : [];

  return (
    <View style={styles.card} testID={`account-${source}`}>
      <Text style={styles.cardTitle}>{SOURCE_NAME[source]}</Text>
      {account ? (
        <>
          <Text style={styles.body}>
            {account.username} · {account.gameCount} games imported
          </Text>
          {ratings.length > 0 ? (
            <View style={styles.ratings}>
              {ratings.map(([timeClass, rating]) => (
                <View key={timeClass} style={styles.rating}>
                  <Text style={styles.ratingValue}>{rating}</Text>
                  <Text style={styles.ratingLabel}>{capitalise(timeClass)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.body}>No rated games yet.</Text>
          )}
          <View style={styles.row}>
            <View style={styles.cell}>
              <Button title={busy ? 'Syncing…' : 'Sync now'} onPress={() => sync(account.username)} disabled={busy} />
            </View>
            <View style={styles.cell}>
              <Button title="Unlink" variant="secondary" onPress={unlink} disabled={busy} />
            </View>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.body}>
            Enter your {SOURCE_NAME[source]} username. Games there are public, so no password is needed.
          </Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder={`${SOURCE_NAME[source]} username`}
            placeholderTextColor={theme.textDim}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={() => username.trim() && !busy && sync(username)}
            testID={`username-${source}`}
          />
          <Button
            title={busy ? 'Importing…' : 'Link and import games'}
            onPress={() => sync(username)}
            disabled={busy || username.trim() === ''}
          />
        </>
      )}
      {message && <Text style={styles.body}>{message}</Text>}
      {levelNote && (
        <>
          <Text style={styles.level} testID="level-note">{levelNote}</Text>
          <Button title="See your coaching plan" onPress={() => router.replace('/')} />
        </>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

export default function Accounts() {
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof loadAccounts>> | null>(null);
  useEffect(() => {
    loadAccounts().then(setAccounts);
  }, []);
  const { session } = useAuth();
  const [restored, setRestored] = useState<string | null>(null);
  if (!accounts) return <View style={styles.screen} />;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <AccountCard source="chesscom" initial={accounts.chesscom} />
        <AccountCard source="lichess" initial={accounts.lichess} />
        <Button title="View your games" variant="secondary" onPress={() => router.push('/games')} />
        {session && (
          <Button
            title="Restore games from your account"
            variant="secondary"
            onPress={async () => {
              try {
                const games = await fetchBackedUpGames();
                await putGames(games);
                setRestored(games.length === 0 ? 'No games are saved in your account yet.' : `Restored ${games.length} games.`);
              } catch {
                setRestored("Couldn't reach your account. Try again later.");
              }
            }}
          />
        )}
        {restored && <Text style={styles.note}>{restored}</Text>}
        <Text style={styles.note}>
          The first import brings in your last 12 months from Chess.com and your last 300 games from
          Lichess. Sync again any time to add new games.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 480, gap: 16, marginTop: 8 },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 18, gap: 12 },
  cardTitle: { color: theme.text, fontSize: 20, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 15, lineHeight: 21 },
  note: { color: theme.textDim, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  level: { color: theme.accent, fontSize: 15, fontWeight: '700', lineHeight: 21 },
  error: { color: theme.danger, fontSize: 15 },
  input: { backgroundColor: theme.bg, color: theme.text, borderRadius: 10, padding: 14, fontSize: 16 },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rating: { backgroundColor: theme.bg, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', minWidth: 78 },
  ratingValue: { color: theme.text, fontSize: 22, fontWeight: '800' },
  ratingLabel: { color: theme.textDim, fontSize: 12 },
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1 },
});
