import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DeepAnalysis } from '../components/DeepAnalysis';
import { Meter } from '../components/LessonBits';
import { MiniBoard } from '../components/MiniBoard';
import { Empty, Screen, Section } from '../components/Screen';
import { Stats } from '../components/Stats';
import { Txt } from '../components/Txt';
import { LEAK_INFO, summarise } from '../lib/coach/advice';
import type { Leak, OpeningStat } from '../lib/coach/profile';
import { useCoachData } from '../lib/coach/useCoachData';
import { leakScene, type Scene } from '../lib/scenes/scenes';
import { size, space, theme } from '../lib/theme';

const times = (n: number) => (n === 1 ? 'Once' : n === 2 ? 'Twice' : `${n} times`);

/** A habit that costs games, with the worst time it happened on the board. */
function LeakCard({ leak, scene }: { leak: Leak; scene: Scene | null }) {
  const info = LEAK_INFO[leak.key];
  return (
    <Card testID="leak">
      <View style={styles.row}>
        {scene && <MiniBoard scene={scene} width={size.thumb} />}
        <View style={styles.fill}>
          <Txt variant="heading">{info.title}</Txt>
          <Txt variant="small" color={theme.textDim}>
            {times(leak.count)}, {Math.round(leak.share * 100)}% of what you give away
          </Txt>
          <View style={styles.meter}>
            <Meter value={leak.share} color={theme.blunder} />
          </View>
        </View>
      </View>
      <Txt>{info.what}</Txt>
      <Txt color={theme.textDim}>{info.fix}</Txt>
      <View style={styles.actions}>
        <View style={styles.fill}>
          <Button
            title="Lessons"
            variant="secondary"
            onPress={() => router.push({ pathname: '/train/lessons', params: { leak: leak.key } })}
          />
        </View>
        {info.theme && (
          <View style={styles.fill}>
            <Button
              title="Puzzles"
              variant="secondary"
              onPress={() => router.push({ pathname: '/train/puzzles', params: { theme: info.theme } })}
            />
          </View>
        )}
      </View>
    </Card>
  );
}

function OpeningLineStat({ opening: o }: { opening: OpeningStat }) {
  return (
    <View>
      <Txt variant="heading">
        {o.name} as {o.color === 'w' ? 'White' : 'Black'}
      </Txt>
      <Txt variant="small" color={theme.textDim}>
        {o.games} games, scoring {o.score.toFixed(0)}%. {o.winAfterOpening.toFixed(0)}% winning chances after move 10.
      </Txt>
    </View>
  );
}

export default function Insights() {
  const { loading, games, analyses, profile, level, queue } = useCoachData();
  if (loading) return <View />;

  const unanalysed = games.length - analyses.size;

  if (!profile) {
    return (
      <Empty
        title="What’s costing you games?"
        text={
          games.length === 0
            ? 'Link your Chess.com or Lichess account and the coach will find out.'
            : queue.remaining > 0
              ? `Studying your games: ${queue.finished} of ${queue.finished + queue.remaining} done.`
              : 'Your games are here. Once they’re analysed, this page shows the habits behind your losses.'
        }
      >
        {games.length === 0 ? (
          <Button title="Link an account" onPress={() => router.push('/accounts')} />
        ) : queue.remaining === 0 ? (
          <AnalyseButtons games={games} unanalysed={unanalysed} started={analyses.size > 0} />
        ) : (
          <Meter value={queue.finished / (queue.finished + queue.remaining)} />
        )}
      </Empty>
    );
  }

  const phases = (['opening', 'middlegame', 'endgame'] as const).filter((p) => profile.phases[p].moves > 0);
  const weakOpenings = profile.openings.slice(0, 3);
  const strongOpenings = profile.openings.length > 3 ? [...profile.openings].reverse().slice(0, 3) : [];
  const { chances, converted } = profile.conversion;

  return (
    <Screen>
      <Stats
        stats={[
          { value: `${profile.accuracy.toFixed(0)}%`, label: 'accuracy', testID: 'stat-accuracy' },
          { value: profile.blundersPerGame.toFixed(1), label: 'blunders a game' },
          { value: profile.games, label: 'games studied' },
        ]}
      />
      <Txt testID="summary">{summarise(profile, level?.band ?? null)}</Txt>
      <DeepAnalysis
        games={profile.games}
        payload={{ profile: { ...profile, leaks: profile.leaks.map(({ examples, ...l }) => l) }, level }}
      />

      {queue.remaining > 0 ? (
        <Txt variant="small" color={theme.textDim}>
          Still studying: {queue.finished} of {queue.finished + queue.remaining} done. These numbers update as it goes.
        </Txt>
      ) : (
        <AnalyseButtons games={games} unanalysed={unanalysed} started variant="secondary" />
      )}

      <Section title="Your biggest leaks" note="The habits that cost you most, worst first." />
      {profile.leaks.length === 0 ? (
        <Txt>No mistakes or blunders found in the analysed games.</Txt>
      ) : (
        profile.leaks.slice(0, 5).map((leak) => <LeakCard key={leak.key} leak={leak} scene={leakScene(leak, games, analyses)} />)
      )}

      <Section title="Accuracy by phase" />
      <Card>
        {phases.map((phase) => (
          <View key={phase} style={styles.phase}>
            <View style={styles.between}>
              <Txt>{phase[0].toUpperCase() + phase.slice(1)}</Txt>
              <Txt variant="label">{profile.phases[phase].accuracy.toFixed(0)}%</Txt>
            </View>
            <Meter value={profile.phases[phase].accuracy / 100} />
          </View>
        ))}
      </Card>

      {profile.openings.length > 0 && (
        <>
          <Section title="Openings" />
          <Card>
            <Txt variant="label" color={theme.textDim}>
              Where you come out worst
            </Txt>
            {weakOpenings.map((o) => (
              <OpeningLineStat key={o.color + o.name} opening={o} />
            ))}
            {strongOpenings.length > 0 && (
              <Txt variant="label" color={theme.textDim}>
                And best
              </Txt>
            )}
            {strongOpenings.map((o) => (
              <OpeningLineStat key={o.color + o.name} opening={o} />
            ))}
            <Button title="Train your openings" variant="secondary" onPress={() => router.push('/train/openings')} />
          </Card>
        </>
      )}

      <Section title="Finishing and focus" />
      <Card>
        {chances > 0 && (
          <Txt>
            You won {converted} of the {chances} games where you had a winning position.
          </Txt>
        )}
        {profile.endgames.games > 0 && (
          <Txt>
            Games reaching an endgame: {profile.endgames.games}, scoring {profile.endgames.score.toFixed(0)}%.
          </Txt>
        )}
        {profile.tilt && (
          <Txt>
            Straight after a loss you score {profile.tilt.afterLossScore.toFixed(0)}%, against{' '}
            {profile.tilt.otherScore.toFixed(0)}% otherwise ({profile.tilt.afterLoss} such games).
            {profile.tilt.afterLossScore + 8 < profile.tilt.otherScore ? ' Take a break after a loss.' : ''}
          </Txt>
        )}
        {!profile.hasClockData && (
          <Txt variant="small" color={theme.textDim}>
            These games carry no clock data, so time management isn’t assessed.
          </Txt>
        )}
        <Button title="Practice endgames" variant="secondary" onPress={() => router.push('/train/endgames')} />
      </Card>

      <View style={styles.plan}>
        <Button title="See your study plan" onPress={() => router.push('/plan')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  actions: { flexDirection: 'row', gap: space.md },
  fill: { flex: 1 },
  meter: { marginTop: space.sm },
  phase: { gap: space.xs },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  plan: { marginTop: space.md },
});
