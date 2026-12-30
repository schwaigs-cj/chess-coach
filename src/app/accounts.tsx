import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { Screen } from '../components/Screen';
import { Stats } from '../components/Stats';
import { TextLink } from '../components/TextLink';
import { Txt } from '../components/Txt';
import {
  loadAccounts,
  SOURCE_NAME,
  syncAccount,
  unlinkAccount,
  type LinkedAccount,
  type Source,
} from '../lib/import';
import { useSyncVersion } from '../lib/import/autoSync';
import { useAuth } from '../lib/auth';
import { getAllGames, putGames } from '../lib/gameStore';
import { levelOf } from '../lib/coach/level';
import { fetchBackedUpGames } from '../lib/sync';
import { space, theme } from '../lib/theme';

const formatTime = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const capitalise = (s: string) => s[0].toUpperCase() + s.slice(1);

function AccountCard({ source, initial, primary }: { source: Source; initial?: LinkedAccount; /** Linking it is the screen's main action. */ primary: boolean }) {
  const [account, setAccount] = useState(initial);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [levelNote, setLevelNote] = useState<string | null>(null);

  const synced = useSyncVersion();
  useEffect(() => {
    if (synced > 0) loadAccounts().then((accounts) => setAccount(accounts[source]));
  }, [synced, source]);

  async function sync(name: string) {
    setBusy(true);
    setError(null);
    try {
      const result = await syncAccount(source, name, setMessage);
      if (!result) return setMessage(null);
      const { account: updated, added } = result;
      setAccount(updated);
      setMessage(added === 0 ? 'Up to date. No new games.' : `Imported ${added} new games.`);
      const level = levelOf(Object.values(await loadAccounts()), null, await getAllGames());
      setLevelNote(level ? `Your level is ${level.rating}, from your ${level.source} rating.` : null);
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
    <Card testID={`account-${source}`}>
      <View style={styles.head}>
        <Txt variant="title" style={styles.fill}>
          {SOURCE_NAME[source]}
        </Txt>
        {account && <TextLink title="Unlink" onPress={unlink} disabled={busy} />}
      </View>
      {account ? (
        <>
          <Txt color={theme.textDim}>
            {account.gameCount} games imported for {account.username}
          </Txt>
          {ratings.length > 0 ? (
            <Stats stats={ratings.map(([timeClass, rating]) => ({ value: rating, label: capitalise(timeClass) }))} />
          ) : (
            <Txt color={theme.textDim}>No rated games yet.</Txt>
          )}
          <Txt variant="small" color={theme.textDim} testID={`synced-${source}`}>
            New games come in by themselves when you open the app. Last checked {formatTime(account.lastSyncedAt)}.
          </Txt>
          <Button
            title={busy ? 'Getting your games…' : 'Check now'}
            variant="secondary"
            onPress={() => sync(account.username)}
            disabled={busy}
          />
        </>
      ) : (
        <>
          <Txt color={theme.textDim}>Your games there are public, so your username is all it takes. No password.</Txt>
          <Field
            label={`${SOURCE_NAME[source]} username`}
            value={username}
            onChangeText={setUsername}
            placeholder={`${SOURCE_NAME[source]} username`}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={() => username.trim() && !busy && sync(username)}
            testID={`username-${source}`}
          />
          <Button
            title={busy ? 'Importing…' : 'Link and import games'}
            variant={primary ? 'primary' : 'secondary'}
            onPress={() => sync(username)}
            disabled={busy || username.trim() === ''}
          />
        </>
      )}
      {message && <Txt color={theme.textDim}>{message}</Txt>}
      {levelNote && (
        <>
          <Txt variant="heading" color={theme.accent} testID="level-note">
            {levelNote}
          </Txt>
          <Button title="See your coaching plan" onPress={() => router.replace('/')} />
        </>
      )}
      {error && <Txt color={theme.danger}>{error}</Txt>}
    </Card>
  );
}

export default function Accounts() {
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof loadAccounts>> | null>(null);
  useEffect(() => {
    loadAccounts().then(setAccounts);
  }, []);
  const { session } = useAuth();
  const [restored, setRestored] = useState<string | null>(null);
  if (!accounts) return <View />;

  return (
    <Screen gap="lg">
      <AccountCard source="chesscom" initial={accounts.chesscom} primary />
      <AccountCard source="lichess" initial={accounts.lichess} primary={false} />
      <Txt variant="small" color={theme.textDim}>
        The first import brings in your last 12 months from Chess.com and your last 300 games from Lichess.
      </Txt>
      <Button title="See your games" variant="secondary" onPress={() => router.push('/games')} />
      {session && (
        <Button
          title="Restore games from your account"
          variant="quiet"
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
      {restored && (
        <Txt color={theme.textDim} center>
          {restored}
        </Txt>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
});
