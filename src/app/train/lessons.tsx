import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button } from '../../components/Button';
import { Meter } from '../../components/LessonBits';
import { UNIT_INFO, type Lesson, type Unit } from '../../lib/lessons/lesson';
import { nextStep, PRACTICE_SET, practiceQueue, REVIEW_UNLOCK, stageOf, summarise, type Stage } from '../../lib/lessons/progress';
import { useLessons } from '../../lib/lessons/useLessons';
import { radius, theme } from '../../lib/theme';

const STAGE: Record<Stage, { label: string; color: string }> = {
  new: { label: 'New', color: theme.textMuted },
  learned: { label: 'Learned', color: '#5FA8E8' },
  practising: { label: 'Practising', color: '#F0C15C' },
  mastered: { label: 'Mastered', color: theme.accent },
};

const ROWS = 6;

const learn = (id: string): Href => ({ pathname: '/train/lesson', params: { ids: id } });
const practise = (ids: string[]): Href => ({ pathname: '/train/lesson', params: { ids: ids.join(','), mode: 'practice' } });

/** Your blunders as a course: units by kind of mistake, Learn → Practice → Mixed review. */
export default function Lessons() {
  const { leak } = useLocalSearchParams<{ leak?: string }>();
  const data = useLessons();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [onlyUnit, setOnlyUnit] = useState<string | undefined>(leak);

  if (data.loading) return <View style={styles.screen} />;
  if (data.lessons.length === 0) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.title}>Blunder lessons</Text>
        <Text style={styles.body}>
          {data.analysed > 0
            ? 'No mistakes or blunders to learn from in your analysed games. Nice. Import and analyse more games and lessons will appear here.'
            : 'Each mistake in your own games becomes a short lesson: what went wrong, the move that fixes it, then practice from memory. Analyse a few games to get started.'}
        </Text>
        <Button title={data.games > 0 ? 'Go to your games' : 'Import your games'} onPress={() => router.push(data.games > 0 ? '/games' : '/accounts')} />
      </View>
    );
  }

  const { progress, deck } = data;
  const summary = summarise(data.lessons, progress, deck);
  const next = nextStep(data.lessons, progress, deck);
  const due = practiceQueue(data.lessons, progress, deck);
  const learnedCount = data.lessons.filter((l) => stageOf(l.id, progress, deck) !== 'new').length;
  const filtered = data.units.filter((u) => u.unit === onlyUnit);
  const units = filtered.length ? filtered : data.units;
  const nextLesson = next?.kind === 'learn' ? data.lessons.find((l) => l.id === next.id) : undefined;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <View style={styles.card}>
          <Text style={styles.label}>
            Blunder lessons{data.streak > 0 ? ` · ${data.streak}-day streak` : ''}
          </Text>
          <View style={styles.stats}>
            <Stat value={`${summary.discovered}/${summary.total}`} label="discovered" testID="lessons-discovered" />
            <Stat value={String(summary.mastered)} label="mastered" testID="lessons-mastered" />
            <Stat value={String(summary.points)} label="points" testID="lessons-points" />
          </View>
          <Meter value={summary.total ? summary.mastered / summary.total : 0} />
          <Text style={styles.dim}>
            Every lesson is a position from your own games. Learn it once with guidance, then recall it from memory until it
            sticks.
          </Text>
        </View>

        {next && (
          <View style={[styles.card, styles.cta]} testID="lessons-next">
            <Text style={styles.label}>{next.kind === 'practice' ? 'Up next · practice' : 'Up next · new lesson'}</Text>
            <Text style={styles.cardTitle}>
              {next.kind === 'practice'
                ? `Recall ${next.ids.length} position${next.ids.length === 1 ? '' : 's'} from memory`
                : `${UNIT_INFO[nextLesson!.unit].title}: move ${nextLesson!.moveNumber.replace(/[.…]$/, '')} vs ${nextLesson!.opponent}`}
            </Text>
            <Text style={styles.body}>
              {next.kind === 'practice'
                ? 'They’re due now. Recalling them just as they start to fade is what makes them stick.'
                : 'See what your move allowed, then find the fix on the board.'}
            </Text>
            <Button title="Continue" onPress={() => router.push(next.kind === 'practice' ? practise(next.ids) : learn(next.id))} />
          </View>
        )}

        <Text style={styles.heading}>Modes</Text>
        <View style={styles.modes}>
          <Mode title="Learn" detail="Guided, one step at a time" unlocked onPress={nextLesson ? () => router.push(learn(nextLesson.id)) : undefined} />
          <Mode
            title="Practice"
            detail={learnedCount === 0 ? 'Learn a lesson to unlock' : due.length ? `${due.length} due now` : 'Nothing due right now'}
            unlocked={learnedCount > 0}
            onPress={due.length ? () => router.push(practise(due.slice(0, PRACTICE_SET))) : undefined}
          />
          <Mode
            title="Mixed review"
            detail={
              learnedCount < REVIEW_UNLOCK
                ? `Learn ${REVIEW_UNLOCK - learnedCount} more to unlock`
                : 'All your mistakes, shuffled, no hints'
            }
            unlocked={learnedCount >= REVIEW_UNLOCK}
            onPress={() => router.push('/train/mistakes')}
          />
        </View>

        <View style={styles.headRow}>
          <Text style={styles.heading}>Your course</Text>
          {filtered.length > 0 && data.units.length > 1 && (
            <Pressable onPress={() => setOnlyUnit(undefined)} accessibilityRole="button">
              <Text style={styles.link}>Show all units</Text>
            </Pressable>
          )}
        </View>
        {units.map(({ unit, lessons }) => (
          <UnitCard
            key={unit}
            unit={unit}
            lessons={lessons}
            stage={(l) => stageOf(l.id, progress, deck)}
            expanded={!!open[unit]}
            onToggle={() => setOpen({ ...open, [unit]: !open[unit] })}
          />
        ))}
      </View>
    </ScrollView>
  );
}

function Stat({ value, label, testID }: { value: string; label: string; testID?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} testID={testID}>
        {value}
      </Text>
      <Text style={styles.dim}>{label}</Text>
    </View>
  );
}

function Mode({ title, detail, unlocked, onPress }: { title: string; detail: string; unlocked: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={unlocked ? onPress : undefined}
      disabled={!unlocked || !onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !unlocked || !onPress }}
      style={({ pressed }) => [styles.mode, !unlocked && styles.locked, pressed && { opacity: 0.7 }]}
    >
      <Text style={styles.modeTitle}>
        {unlocked ? '' : '🔒 '}
        {title}
      </Text>
      <Text style={styles.dim}>{detail}</Text>
    </Pressable>
  );
}

type UnitProps = {
  unit: Unit;
  lessons: Lesson[];
  stage: (l: Lesson) => Stage;
  expanded: boolean;
  onToggle: () => void;
};

function UnitCard({ unit, lessons, stage, expanded, onToggle }: UnitProps) {
  const info = UNIT_INFO[unit];
  const stages = lessons.map(stage);
  const learned = stages.filter((s) => s !== 'new').length;
  const mastered = stages.filter((s) => s === 'mastered').length;
  const shown = expanded ? lessons : lessons.slice(0, ROWS);
  return (
    <View style={styles.card} testID={`unit-${unit}`}>
      <Text style={styles.cardTitle}>{info.title}</Text>
      <Text style={styles.dim}>
        {info.blurb} {learned} of {lessons.length} learned · {mastered} mastered
      </Text>
      <Meter value={lessons.length ? (learned + mastered) / (2 * lessons.length) : 0} />
      {shown.map((lesson, i) => {
        const s = stages[i];
        return (
          <Pressable
            key={lesson.id}
            onPress={() => router.push(s === 'new' || s === 'learned' ? learn(lesson.id) : practise([lesson.id]))}
            style={({ pressed }) => [styles.lessonRow, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
          >
            <View style={[styles.dot, { backgroundColor: STAGE[s].color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                Move {lesson.moveNumber.replace(/[.…]$/, '')} vs {lesson.opponent}
              </Text>
              <Text style={styles.dim}>
                {lesson.cls === 'blunder' ? 'Blunder' : 'Mistake'} · you played {lesson.played.san}
              </Text>
            </View>
            <Text style={[styles.stage, { color: STAGE[s].color }]}>{STAGE[s].label}</Text>
          </Pressable>
        );
      })}
      {lessons.length > ROWS && (
        <Pressable onPress={onToggle} accessibilityRole="button">
          <Text style={styles.link}>{expanded ? 'Show fewer' : `Show all ${lessons.length}`}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  empty: { gap: 16, paddingTop: 48, maxWidth: 440, alignSelf: 'center' },
  column: { width: '100%', maxWidth: 560, gap: 12 },
  card: { backgroundColor: theme.panel, borderRadius: radius.lg, padding: 16, gap: 10 },
  cta: { borderLeftWidth: 4, borderLeftColor: theme.accent },
  title: { color: theme.text, fontSize: 26, fontWeight: '800' },
  cardTitle: { color: theme.text, fontSize: 19, fontWeight: '800' },
  heading: { color: theme.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  label: { color: theme.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 13, lineHeight: 19 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, backgroundColor: theme.surface, borderRadius: radius.md, padding: 10, alignItems: 'center' },
  statValue: { color: theme.text, fontSize: 22, fontWeight: '800' },
  modes: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  mode: { flexGrow: 1, flexBasis: '30%', backgroundColor: theme.panel, borderRadius: radius.lg, padding: 12, gap: 3 },
  locked: { opacity: 0.55 },
  modeTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.surface, borderRadius: radius.md, padding: 10 },
  rowTitle: { color: theme.text, fontSize: 15, fontWeight: '700' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  stage: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
});
