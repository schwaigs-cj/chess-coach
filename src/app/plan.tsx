import { StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { Meter } from '../components/LessonBits';
import { MiniBoard } from '../components/MiniBoard';
import { Screen, Section } from '../components/Screen';
import { Txt } from '../components/Txt';
import { BAND_SKIP, CATEGORY_LABEL } from '../lib/coach/advice';
import { BAND_GOAL } from '../lib/coach/level';
import { DEFAULT_BAND, type Task } from '../lib/coach/plan';
import { usePlan } from '../lib/coach/usePlan';
import { taskScene, type Scene } from '../lib/scenes/scenes';
import { saveSettings } from '../lib/settings';
import { size, space, theme } from '../lib/theme';

const HOURS = [2, 3.5, 5, 7, 10];

function TaskCard({ task, scene, primary }: { task: Task; scene: Scene | null; primary?: boolean }) {
  return (
    <Card testID="plan-task">
      <View style={styles.row}>
        {scene && <MiniBoard scene={scene} width={size.thumb} />}
        <View style={styles.fill}>
          <Txt variant="heading">{task.title}</Txt>
          <Txt variant="small" color={theme.textDim}>
            {CATEGORY_LABEL[task.category]}, {task.done} of {task.target} min this week
          </Txt>
          <View style={styles.meter}>
            <Meter value={task.done / Math.max(1, task.target)} />
          </View>
        </View>
      </View>
      <Txt color={theme.textDim}>{task.detail}</Txt>
      <Button title="Start" variant={primary ? 'primary' : 'secondary'} onPress={() => router.push(task.href as Href)} />
    </Card>
  );
}

/** The week's training, split by what this player's games say they need. */
export default function StudyPlan() {
  const { loading, games, analyses, level, profile, plan, settings, setSettings } = usePlan();
  if (loading) return <View />;
  const band = level?.band ?? DEFAULT_BAND;
  const todayIds = new Set(plan.today.map((t) => t.category));

  const scene = (task: Task) => taskScene(task, { games, analyses, profile });

  return (
    <Screen>
      <View style={styles.focus}>
        <Txt variant="headline">{BAND_GOAL[band]}</Txt>
        <Txt color={theme.textDim}>{BAND_SKIP[band]}</Txt>
      </View>
      {!level && (
        <>
          <Button title="Link Chess.com or Lichess" onPress={() => router.push('/accounts')} />
          <Button title="Find my level with the bot" variant="secondary" onPress={() => router.push('/placement')} />
        </>
      )}
      {!profile && (
        <Txt color={theme.textDim}>This is the standard plan for your level. Analyse your games and it adjusts to your own mistakes.</Txt>
      )}

      <Section title="Today" note={`About ${plan.todayMinutes} minutes, starting with what you’ve done least of.`} />
      {plan.today.length === 0 ? (
        <Txt>You have hit every target this week. Anything extra is a bonus.</Txt>
      ) : (
        plan.today.map((task, i) => <TaskCard key={task.category} task={task} scene={scene(task)} primary={i === 0 && !!level} />)
      )}

      {plan.tasks.some((t) => !todayIds.has(t.category)) && <Section title="Rest of the week" />}
      {plan.tasks
        .filter((t) => !todayIds.has(t.category))
        .map((task) => (
          <TaskCard key={task.category} task={task} scene={scene(task)} />
        ))}

      <Section title="Time each week" note="The plan shares this out between tasks." />
      <View style={styles.chips}>
        {HOURS.map((hours) => (
          <Chip
            key={hours}
            title={`${hours} h`}
            on={settings.weeklyMinutes === hours * 60}
            onPress={() => {
              const next = { ...settings, weeklyMinutes: hours * 60 };
              setSettings(next);
              saveSettings(next);
            }}
          />
        ))}
      </View>

      <View style={styles.why}>
        <Button title="Why this plan? See your insights" variant="quiet" onPress={() => router.push('/insights')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  focus: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  fill: { flex: 1 },
  meter: { marginTop: space.sm },
  chips: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  why: { marginTop: space.md },
});
