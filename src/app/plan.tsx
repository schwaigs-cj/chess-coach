import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Button } from '../components/Button';
import { BAND_SKIP, CATEGORY_LABEL } from '../lib/coach/advice';
import { BAND_GOAL, BAND_LABEL } from '../lib/coach/level';
import { DEFAULT_BAND, type Task } from '../lib/coach/plan';
import { usePlan } from '../lib/coach/usePlan';
import { saveSettings } from '../lib/settings';
import { theme } from '../lib/theme';

const HOURS = [2, 3.5, 5, 7, 10];

function TaskCard({ task, primary }: { task: Task; primary?: boolean }) {
  const share = Math.min(100, (task.done / Math.max(1, task.target)) * 100);
  return (
    <View style={styles.card} testID="plan-task">
      <View style={styles.between}>
        <Text style={styles.category}>{CATEGORY_LABEL[task.category]}</Text>
        <Text style={styles.dim}>
          {task.done} of {task.target} min this week
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${share}%` }]} />
      </View>
      <Text style={styles.cardTitle}>{task.title}</Text>
      <Text style={styles.body}>{task.detail}</Text>
      <Button title="Start" variant={primary ? 'primary' : 'secondary'} onPress={() => router.push(task.href as Href)} />
    </View>
  );
}

/** The week's training, split by what this player's games say they need. */
export default function StudyPlan() {
  const { loading, level, profile, plan, settings, setSettings, streak } = usePlan();
  if (loading) return <View style={styles.screen} />;
  const band = level?.band ?? DEFAULT_BAND;
  const todayIds = new Set(plan.today.map((t) => t.category));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <View style={styles.card}>
          <Text style={styles.dim}>
            {level ? `${BAND_LABEL[band]} · rated about ${level.rating} (${level.source})` : 'No rating yet'}
          </Text>
          <Text style={styles.goal}>{BAND_GOAL[band]}</Text>
          <Text style={styles.body}>{BAND_SKIP[band]}</Text>
          {!level && (
            <>
              <Button title="Link Chess.com or Lichess" variant="secondary" onPress={() => router.push('/accounts')} />
              <Button title="Find my level with the bot" variant="secondary" onPress={() => router.push('/placement')} />
            </>
          )}
          {!profile && (
            <Text style={styles.dim}>
              This is the standard plan for your level. Analyse your games and it adjusts to your own mistakes.
            </Text>
          )}
        </View>

        <Text style={styles.heading}>Time each week</Text>
        <View style={styles.chips}>
          {HOURS.map((hours) => {
            const on = settings.weeklyMinutes === hours * 60;
            return (
              <Pressable
                key={hours}
                onPress={() => {
                  const next = { ...settings, weeklyMinutes: hours * 60 };
                  setSettings(next);
                  saveSettings(next);
                }}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{hours} h</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.heading}>
          Today · about {plan.todayMinutes} minutes{streak > 1 ? ` · ${streak}-day streak` : ''}
        </Text>
        {plan.today.length === 0 ? (
          <Text style={styles.body}>You have hit every target this week. Anything extra is a bonus.</Text>
        ) : (
          plan.today.map((task, i) => <TaskCard key={task.category} task={task} primary={i === 0} />)
        )}

        {plan.tasks.some((t) => !todayIds.has(t.category)) && <Text style={styles.heading}>Rest of the week</Text>}
        {plan.tasks
          .filter((t) => !todayIds.has(t.category))
          .map((task) => (
            <TaskCard key={task.category} task={task} />
          ))}

        <Button title="Why this plan? See your insights" variant="secondary" onPress={() => router.push('/insights')} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 12 },
  heading: { color: theme.text, fontSize: 20, fontWeight: '800', marginTop: 8 },
  goal: { color: theme.text, fontSize: 22, fontWeight: '800' },
  card: { backgroundColor: theme.panel, borderRadius: 12, padding: 16, gap: 8 },
  cardTitle: { color: theme.text, fontSize: 17, fontWeight: '800' },
  category: { color: theme.accent, fontSize: 13, fontWeight: '800', textTransform: 'uppercase' },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 13, lineHeight: 19 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: theme.surface, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: theme.accent },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18, backgroundColor: theme.surface },
  chipOn: { backgroundColor: theme.accent },
  chipText: { color: theme.textDim, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: theme.accentText },
});
