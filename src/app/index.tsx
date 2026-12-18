import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button } from '../components/Button';
import { useAuth } from '../lib/auth';
import { analysisAvailable, enqueueUnanalysed } from '../lib/analysis/queue';
import { CATEGORY_LABEL, LEAK_INFO } from '../lib/coach/advice';
import { BAND_GOAL, fromAccount } from '../lib/coach/level';
import { usePlan } from '../lib/coach/usePlan';
import { isRated, MIN_GAMES } from '../lib/placement';
import { theme } from '../lib/theme';

function Tile({ title, detail, href }: { title: string; detail: string; href: Href }) {
  return (
    <Pressable
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
    >
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={styles.dim}>{detail}</Text>
    </Pressable>
  );
}

export default function Home() {
  const { configured, session } = useAuth();
  const { loading, games, analyses, accounts, placement, profile, level, queue, plan, streak } = usePlan();
  if (loading) return <View style={styles.screen} />;

  const placing = placement !== null && !isRated(placement);
  const unanalysed = games.length - analyses.size;
  const next = plan.today[0];
  const topLeak = profile?.leaks[0];

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        {level ? (
          <View style={styles.card}>
            <Text style={styles.dim}>Your rating · {level.source}</Text>
            <Text style={styles.rating} testID="home-rating">
              {level.rating}
            </Text>
            <Text style={styles.goal}>{BAND_GOAL[level.band]}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.title}>Your AI chess coach</Text>
            <Text style={styles.body}>
              Already play on Chess.com or Lichess? Link your account and the coach takes your level from your rating
              and games, no test needed. New to online chess? Play {MIN_GAMES} quick games against the bot instead.
            </Text>
            <Button title="Link Chess.com or Lichess" onPress={() => router.push('/accounts')} />
            <Button
              title={placing ? `Continue placement (game ${placement.games.length + 1} of ${MIN_GAMES})` : 'Find my level with the bot'}
              variant="secondary"
              onPress={() => router.push('/placement')}
            />
          </View>
        )}

        {level && next && (
          <View style={styles.card} testID="home-next">
            <Text style={styles.label}>
              Next up · {CATEGORY_LABEL[next.category]}
              {streak > 1 ? ` · ${streak}-day streak` : ''}
            </Text>
            <Text style={styles.cardTitle}>{next.title}</Text>
            <Text style={styles.body}>{next.detail}</Text>
            <Button title="Start" onPress={() => router.push(next.href as Href)} />
            <Button title="See the whole plan" variant="secondary" onPress={() => router.push('/plan')} />
          </View>
        )}

        {games.length > 0 && (
          <View style={styles.card}>
            {queue.remaining > 0 ? (
              <Text style={styles.body} testID="home-analysis">
                Analysing your games: {queue.finished} of {queue.finished + queue.remaining} done.
              </Text>
            ) : topLeak ? (
              <Text style={styles.body} testID="home-analysis">
                Biggest leak across {profile!.games} games: {LEAK_INFO[topLeak.key].title.toLowerCase()} (
                {Math.round(topLeak.share * 100)}% of the ground you give away).
              </Text>
            ) : (
              <Text style={styles.body}>Your games are imported. Analyse them to see what to work on.</Text>
            )}
            {queue.remaining === 0 && unanalysed > 0 && analysisAvailable && (
              <Button
                title={`Analyse ${unanalysed} game${unanalysed === 1 ? '' : 's'}`}
                variant={profile ? 'secondary' : 'primary'}
                onPress={() => enqueueUnanalysed(games.map((g) => g.id))}
              />
            )}
            {profile && <Button title="See your insights" variant="secondary" onPress={() => router.push('/insights')} />}
          </View>
        )}

        <Text style={styles.heading}>Train</Text>
        <View style={styles.grid}>
          <Tile title="Blunder lessons" detail="Learn from your own mistakes" href="/train/lessons" />
          <Tile title="Puzzles" detail="Fresh, by theme" href="/train/puzzles" />
          <Tile title="Openings" detail="Learn and review lines" href="/train/openings" />
          <Tile title="Endgames" detail="Play them out" href="/train/endgames" />
        </View>

        <Text style={styles.heading}>Play and review</Text>
        <View style={styles.grid}>
          <Tile title="Play the bot" detail="Any level, any time control" href="/play" />
          <Tile title="Your games" detail={games.length > 0 ? `${games.length} imported` : 'Import to review'} href={games.length > 0 ? '/games' : '/accounts'} />
          <Tile title="Study plan" detail="Your week, by priority" href="/plan" />
          <Tile title="Insights" detail="Where you lose ground" href="/insights" />
        </View>

        <View style={styles.grid}>
          <Tile
            title="Accounts"
            detail={accounts.length > 0 ? accounts.map((a) => a.username).join(', ') : 'Chess.com and Lichess'}
            href="/accounts"
          />
          <Tile title="Settings" detail={session ? 'Signed in' : configured ? 'Not signed in' : 'Guest mode'} href="/settings" />
        </View>
        {level && !fromAccount(level) && (
          <Button
            title={placement && isRated(placement) ? 'Review your placement' : 'Play placement games'}
            variant="secondary"
            onPress={() => router.push('/placement')}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 12, marginTop: 8 },
  title: { color: theme.text, fontSize: 28, fontWeight: '800' },
  heading: { color: theme.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 13 },
  label: { color: theme.accent, fontSize: 13, fontWeight: '800', textTransform: 'uppercase' },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 16, gap: 10 },
  cardTitle: { color: theme.text, fontSize: 19, fontWeight: '800' },
  rating: { color: theme.text, fontSize: 48, fontWeight: '800', lineHeight: 52 },
  goal: { color: theme.text, fontSize: 16, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { backgroundColor: theme.panel, borderRadius: 12, padding: 14, gap: 3, flexGrow: 1, flexBasis: '45%' },
  tileTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
});
