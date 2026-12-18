import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { DeepAnalysis } from '../components/DeepAnalysis';
import { analysisAvailable, enqueueUnanalysed } from '../lib/analysis/queue';
import { LEAK_INFO, summarise } from '../lib/coach/advice';
import { BAND_GOAL, BAND_LABEL } from '../lib/coach/level';
import type { Leak } from '../lib/coach/profile';
import { useCoachData } from '../lib/coach/useCoachData';
import { theme } from '../lib/theme';

function Bar({ value, color = theme.accent }: { value: number; color?: string }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.max(2, Math.min(100, value))}%`, backgroundColor: color }]} />
    </View>
  );
}

function LeakCard({ leak, rank }: { leak: Leak; rank: number }) {
  const info = LEAK_INFO[leak.key];
  return (
    <View style={styles.card} testID="leak">
      <Text style={styles.cardTitle}>
        {rank}. {info.title}
      </Text>
      <Text style={styles.dim}>
        {leak.count} times · {Math.round(leak.share * 100)}% of the ground you give away
      </Text>
      <Bar value={leak.share * 100} color={theme.danger} />
      <Text style={styles.body}>{info.what}</Text>
      <Text style={styles.body}>{info.fix}</Text>
      <View style={styles.row}>
        <View style={styles.cell}>
          <Button
            title="Learn from your own"
            variant="secondary"
            onPress={() => router.push({ pathname: '/train/lessons', params: { leak: leak.key } })}
          />
        </View>
        {info.theme && (
          <View style={styles.cell}>
            <Button
              title="Fresh puzzles"
              variant="secondary"
              onPress={() => router.push({ pathname: '/train/puzzles', params: { theme: info.theme } })}
            />
          </View>
        )}
      </View>
    </View>
  );
}

export default function Insights() {
  const { loading, games, analyses, profile, level, queue } = useCoachData();
  if (loading) return <View style={styles.screen} />;

  const unanalysed = games.length - analyses.size;

  if (!profile) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.body}>
          {games.length === 0
            ? 'Link your Chess.com or Lichess account and the coach will find what is costing you games.'
            : queue.remaining > 0
              ? `Analysing your games… ${queue.finished} of ${queue.finished + queue.remaining} done.`
              : 'Your games are imported but not analysed yet.'}
        </Text>
        {games.length === 0 ? (
          <Button title="Link an account" onPress={() => router.push('/accounts')} />
        ) : queue.remaining === 0 && analysisAvailable ? (
          <Button title={`Analyse ${unanalysed} games`} onPress={() => enqueueUnanalysed(games.map((g) => g.id))} />
        ) : null}
      </View>
    );
  }

  const phases = (['opening', 'middlegame', 'endgame'] as const).filter((p) => profile.phases[p].moves > 0);
  const weakOpenings = profile.openings.slice(0, 3);
  const strongOpenings = profile.openings.length > 3 ? [...profile.openings].reverse().slice(0, 3) : [];
  const { chances, converted } = profile.conversion;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <View style={styles.card}>
          {level && (
            <Text style={styles.dim}>
              {BAND_LABEL[level.band]} · {BAND_GOAL[level.band]}
            </Text>
          )}
          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue} testID="stat-accuracy">{profile.accuracy.toFixed(0)}%</Text>
              <Text style={styles.dim}>accuracy</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{profile.blundersPerGame.toFixed(1)}</Text>
              <Text style={styles.dim}>blunders a game</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{profile.games}</Text>
              <Text style={styles.dim}>games analysed</Text>
            </View>
          </View>
          <Text style={styles.body} testID="summary">{summarise(profile, level?.band ?? null)}</Text>
          <DeepAnalysis
            games={profile.games}
            payload={{ profile: { ...profile, leaks: profile.leaks.map(({ examples, ...l }) => l) }, level }}
          />
        </View>

        {queue.remaining > 0 ? (
          <Text style={styles.dim}>
            Still analysing: {queue.finished} of {queue.finished + queue.remaining} done. These numbers update as it goes.
          </Text>
        ) : unanalysed > 0 && analysisAvailable ? (
          <Button
            title={`Analyse ${unanalysed} more games for a sharper picture`}
            variant="secondary"
            onPress={() => enqueueUnanalysed(games.map((g) => g.id))}
          />
        ) : null}

        <Text style={styles.heading}>Your biggest leaks</Text>
        {profile.leaks.length === 0 ? (
          <Text style={styles.body}>No mistakes or blunders found in the analysed games.</Text>
        ) : (
          profile.leaks.slice(0, 5).map((leak, i) => <LeakCard key={leak.key} leak={leak} rank={i + 1} />)
        )}

        <Text style={styles.heading}>Accuracy by phase</Text>
        <View style={styles.card}>
          {phases.map((phase) => (
            <View key={phase} style={styles.phase}>
              <View style={styles.between}>
                <Text style={styles.body}>{phase[0].toUpperCase() + phase.slice(1)}</Text>
                <Text style={styles.body}>{profile.phases[phase].accuracy.toFixed(0)}%</Text>
              </View>
              <Bar value={profile.phases[phase].accuracy} />
            </View>
          ))}
        </View>

        {profile.openings.length > 0 && (
          <>
            <Text style={styles.heading}>Openings</Text>
            <View style={styles.card}>
              <Text style={styles.dim}>Where you come out of the opening worst</Text>
              {weakOpenings.map((o) => (
                <Text key={o.color + o.name} style={styles.body}>
                  {o.name} as {o.color === 'w' ? 'White' : 'Black'} · {o.games} games · scoring {o.score.toFixed(0)}% ·{' '}
                  {o.winAfterOpening.toFixed(0)}% winning chances after move 10
                </Text>
              ))}
              {strongOpenings.length > 0 && <Text style={styles.dim}>And best</Text>}
              {strongOpenings.map((o) => (
                <Text key={o.color + o.name} style={styles.body}>
                  {o.name} as {o.color === 'w' ? 'White' : 'Black'} · {o.games} games · scoring {o.score.toFixed(0)}% ·{' '}
                  {o.winAfterOpening.toFixed(0)}% winning chances after move 10
                </Text>
              ))}
              <Button title="Train your openings" variant="secondary" onPress={() => router.push('/train/openings')} />
            </View>
          </>
        )}

        <Text style={styles.heading}>Finishing and focus</Text>
        <View style={styles.card}>
          {chances > 0 && (
            <Text style={styles.body}>
              Winning positions converted: {converted} of {chances} ({Math.round((converted / chances) * 100)}%).
            </Text>
          )}
          {profile.endgames.games > 0 && (
            <Text style={styles.body}>
              Games reaching an endgame: {profile.endgames.games}, scoring {profile.endgames.score.toFixed(0)}%.
            </Text>
          )}
          {profile.tilt && (
            <Text style={styles.body}>
              Straight after a loss you score {profile.tilt.afterLossScore.toFixed(0)}%, against{' '}
              {profile.tilt.otherScore.toFixed(0)}% otherwise ({profile.tilt.afterLoss} such games).
              {profile.tilt.afterLossScore + 8 < profile.tilt.otherScore ? ' Take a break after a loss.' : ''}
            </Text>
          )}
          {!profile.hasClockData && (
            <Text style={styles.dim}>These games carry no clock data, so time management isn’t assessed.</Text>
          )}
          <Button title="Practise endgames" variant="secondary" onPress={() => router.push('/train/endgames')} />
        </View>

        <Button title="See your study plan" onPress={() => router.push('/plan')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  empty: { gap: 16, paddingTop: 48, maxWidth: 420, alignSelf: 'center' },
  column: { width: '100%', maxWidth: 560, gap: 14 },
  heading: { color: theme.text, fontSize: 20, fontWeight: '800', marginTop: 8 },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 16, gap: 10 },
  cardTitle: { color: theme.text, fontSize: 17, fontWeight: '800' },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 13, lineHeight: 19 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: theme.text, fontSize: 28, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, backgroundColor: theme.surface, overflow: 'hidden' },
  fill: { height: 8 },
  phase: { gap: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1 },
});
