import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Button } from '../../components/Button';
import { Card, ListGroup, ListRow } from '../../components/Card';
import { Meter } from '../../components/LessonBits';
import { MiniBoard } from '../../components/MiniBoard';
import { PositionRow } from '../../components/PositionRow';
import { Empty, Screen, Section } from '../../components/Screen';
import { Stats } from '../../components/Stats';
import { TextLink } from '../../components/TextLink';
import { Txt } from '../../components/Txt';
import { UNIT_INFO, type Lesson, type Unit } from '../../lib/lessons/lesson';
import { nextStep, PRACTICE_SET, practiceQueue, REVIEW_UNLOCK, stageOf, summarise, type Stage } from '../../lib/lessons/progress';
import { useLessons } from '../../lib/lessons/useLessons';
import { lessonScene } from '../../lib/scenes/scenes';
import { size, space, theme } from '../../lib/theme';

const STAGE: Record<Stage, { label: string; color: string }> = {
  new: { label: 'New', color: theme.textDim },
  learned: { label: 'Learned', color: theme.feature.openings },
  practising: { label: 'Practising', color: theme.lesson },
  mastered: { label: 'Mastered', color: theme.accent },
};

/** Lessons shown per unit before "Show all". */
const ROWS = 3;

const moveNo = (l: Lesson) => l.moveNumber.replace(/[.…]$/, '');

const learn = (id: string): Href => ({ pathname: '/train/lesson', params: { ids: id } });
const practise = (ids: string[]): Href => ({ pathname: '/train/lesson', params: { ids: ids.join(','), mode: 'practice' } });

/** Your blunders as a course: units by kind of mistake, Learn → Practice → Mixed review. */
export default function Lessons() {
  const { leak } = useLocalSearchParams<{ leak?: string }>();
  const data = useLessons();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [onlyUnit, setOnlyUnit] = useState<string | undefined>(leak);

  if (data.loading) return <View />;
  if (data.lessons.length === 0) {
    return (
      <Empty
        title="Your mistakes, one lesson each"
        text={
          data.analysed > 0
            ? 'There’s nothing to learn from yet: no mistakes in your analysed games. Analyse more games and lessons will appear here.'
            : 'See what went wrong, find the move that fixes it, then practise it from memory. Analyse a few games to get started.'
        }
      >
        <Button
          title={data.games > 0 ? 'Go to your games' : 'Import your games'}
          onPress={() => router.push(data.games > 0 ? '/games' : '/accounts')}
        />
      </Empty>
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

  const upNext = nextLesson ?? data.lessons.find((l) => next?.kind === 'practice' && l.id === next.ids[0]);

  return (
    <Screen>
      {next && upNext && (
        <Card testID="lessons-next">
          <View style={styles.next}>
            <MiniBoard scene={lessonScene(upNext)} width={size.clock} tone={theme.room.lessons} />
            <View style={styles.fill}>
              <Txt variant="title">
                {next.kind === 'practice'
                  ? `${next.ids.length} position${next.ids.length === 1 ? ' is' : 's are'} due`
                  : UNIT_INFO[upNext.unit].title}
              </Txt>
              <Txt color={theme.textDim}>
                {next.kind === 'practice'
                  ? 'Recall them now, just as they start to fade.'
                  : `Move ${moveNo(upNext)} against ${upNext.opponent}`}
              </Txt>
            </View>
          </View>
          <Button
            title={next.kind === 'practice' ? 'Practise from memory' : 'Start this lesson'}
            onPress={() => router.push(next.kind === 'practice' ? practise(next.ids) : learn(next.id))}
          />
        </Card>
      )}

      <View style={styles.progress}>
        <Stats
          stats={[
            { value: `${summary.discovered}/${summary.total}`, label: 'learned', testID: 'lessons-discovered' },
            { value: summary.mastered, label: 'mastered', testID: 'lessons-mastered' },
            { value: summary.points, label: 'points', testID: 'lessons-points' },
          ]}
        />
        <Meter value={summary.total ? summary.mastered / summary.total : 0} />
        {data.streak > 0 && (
          <Txt variant="small" color={theme.textDim}>
            You’ve trained {data.streak} day{data.streak === 1 ? '' : 's'} in a row.
          </Txt>
        )}
      </View>

      <Section title="Practise what you’ve learned" />
      <ListGroup plain>
        <ListRow
          title="From memory"
          detail={learnedCount === 0 ? 'Learn one lesson to unlock' : due.length ? `${due.length} due now` : 'Nothing is due right now'}
          off={learnedCount === 0 ? 'locked' : due.length ? undefined : 'idle'}
          onPress={() => router.push(practise(due.slice(0, PRACTICE_SET)))}
        />
        <ListRow
          title="Mixed review"
          detail={learnedCount < REVIEW_UNLOCK ? `Learn ${REVIEW_UNLOCK - learnedCount} more to unlock` : 'All your mistakes, shuffled, no hints'}
          off={learnedCount < REVIEW_UNLOCK ? 'locked' : undefined}
          onPress={() => router.push('/train/mistakes')}
        />
      </ListGroup>

      {filtered.length > 0 && data.units.length > 1 && (
        <View style={styles.all}>
          <Txt color={theme.textDim} style={styles.fill}>
            Showing one kind of mistake
          </Txt>
          <TextLink title="Show them all" onPress={() => setOnlyUnit(undefined)} />
        </View>
      )}
      {units.map(({ unit, lessons }) => (
        <UnitLessons
          key={unit}
          unit={unit}
          lessons={lessons}
          stage={(l) => stageOf(l.id, progress, deck)}
          expanded={!!open[unit]}
          onToggle={() => setOpen({ ...open, [unit]: !open[unit] })}
        />
      ))}
    </Screen>
  );
}

type UnitProps = {
  unit: Unit;
  lessons: Lesson[];
  stage: (l: Lesson) => Stage;
  expanded: boolean;
  onToggle: () => void;
};

function UnitLessons({ unit, lessons, stage, expanded, onToggle }: UnitProps) {
  const info = UNIT_INFO[unit];
  const stages = lessons.map(stage);
  const learned = stages.filter((s) => s !== 'new').length;
  const shown = expanded ? lessons : lessons.slice(0, ROWS);
  return (
    <View style={styles.unit} testID={`unit-${unit}`}>
      <Section
        title={info.title}
        note={info.blurb}
        aside={
          <Txt variant="small" color={theme.textDim}>
            {learned} of {lessons.length} learned
          </Txt>
        }
      />
      {shown.map((lesson, i) => {
        const s = stages[i];
        return (
          <PositionRow
            key={lesson.id}
            scene={lessonScene(lesson)}
            tone={theme.room.lessons}
            title={`Move ${moveNo(lesson)} against ${lesson.opponent}`}
            detail={`${lesson.played.san} was a ${lesson.cls === 'blunder' ? 'blunder' : 'mistake'}`}
            state={s === 'new' ? undefined : { text: STAGE[s].label, color: STAGE[s].color }}
            onPress={() => router.push(s === 'new' || s === 'learned' ? learn(lesson.id) : practise([lesson.id]))}
          />
        );
      })}
      {lessons.length > ROWS && <TextLink title={expanded ? 'Show fewer' : `Show all ${lessons.length}`} onPress={onToggle} />}
    </View>
  );
}

const styles = StyleSheet.create({
  next: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  fill: { flex: 1 },
  progress: { gap: space.md, marginTop: space.md },
  all: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  unit: { gap: space.sm },
});
