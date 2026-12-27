import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { Arrow } from '../../components/BoardArrows';
import { Button, IconButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { Chessboard, type BoardMove } from '../../components/Chessboard';
import { Burst, ChancesSwing, StepBar } from '../../components/LessonBits';
import { BoardScreen, Column, Empty, Screen } from '../../components/Screen';
import { Stats } from '../../components/Stats';
import { Txt } from '../../components/Txt';
import { winPercentFor } from '../../lib/analysis/math';
import { applyUci, materialWonBy } from '../../lib/analysis/tactics';
import { toSpeech } from '../../lib/coach/script';
import { useCoachVoice } from '../../lib/coach/voice';
import { createEngine } from '../../lib/engine';
import { judgeAttempt, type Attempt } from '../../lib/lessons/attempt';
import { describeMove, POINTS, UNIT_INFO, type Lesson, type UciMove } from '../../lib/lessons/lesson';
import { markLearned, markPracticed, nextStep, stageOf } from '../../lib/lessons/progress';
import { useLessons } from '../../lib/lessons/useLessons';
import { logActivity } from '../../lib/train/log';
import { recordReview } from '../../lib/train/srs';
import { size as sizes, space, theme } from '../../lib/theme';

type Mode = 'learn' | 'practice';
/** Learn: what happened (move by move) → your move → the payoff → recap. Practice: your move → payoff. */
type Phase = 'replay' | 'solve' | 'payoff' | 'recap';
const LEARN_PHASES: Phase[] = ['replay', 'solve', 'payoff', 'recap'];
/** Extra engine moves shown after the punishing reply, while they keep capturing or checking. */
const EXTRA_PLIES = 2;

/** One frame of the "what happened" walk-through: a board and a line about it. */
type Frame = { fen: string; move?: UciMove; text: string };

const REPLY_MS = 650;
const DEPTH = 12;

const toArrow = (m: UciMove | { uci: string }, tone: Arrow['tone']): Arrow => ({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), tone });
const squares = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
const uciOf = (m: BoardMove) => m.from + m.to + (m.promotion ?? '');

/**
 * A guided lesson built from one of your own mistakes (learn), or a run of
 * them from memory (practice).
 */
export default function LessonScreen() {
  const params = useLocalSearchParams<{ ids?: string; mode?: Mode }>();
  const mode: Mode = params.mode === 'practice' ? 'practice' : 'learn';
  const ids = useMemo(() => (params.ids ?? '').split(',').filter(Boolean), [params.ids]);
  const data = useLessons();
  const byId = useMemo(() => new Map(data.lessons.map((l) => [l.id, l])), [data.lessons]);

  // Fix the session once the lessons have loaded, so progress changes don't reshuffle it.
  const [session, setSession] = useState<Lesson[] | null>(null);
  useEffect(() => {
    if (session || data.loading) return;
    setSession(ids.map((id) => byId.get(id)).filter((l): l is Lesson => !!l));
  }, [session, data.loading, ids, byId]);

  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);

  if (!session) return <View />;
  if (session.length === 0) {
    return (
      <Empty title="This lesson is gone" text="Its game may have been removed from this device.">
        <Button title="Back to lessons" onPress={() => router.replace('/train/lessons')} />
      </Empty>
    );
  }

  if (index >= session.length) {
    const next = nextStep(data.lessons, data.progress, data.deck);
    const perfect = results.filter(Boolean).length;
    const mastered = session.filter((l) => stageOf(l.id, data.progress, data.deck) === 'mastered').length;
    return (
      <Screen gap="lg">
        <Stack.Screen options={{ title: 'Practice complete' }} />
        <View style={styles.score}>
          <Burst />
          <Txt variant="hero" testID="practice-score">
            {perfect} of {session.length}
          </Txt>
          <Txt variant="heading" color={theme.textDim} center>
            found from memory, first try, no hints
          </Txt>
        </View>
        <Stats
          stats={[
            { value: session.length * POINTS.practice + perfect * POINTS.perfect, label: 'points earned' },
            { value: data.streak, label: data.streak === 1 ? 'day in a row' : 'days in a row' },
            { value: mastered, label: 'mastered' },
          ]}
        />
        <Txt color={theme.textDim}>
          The ones you got come back in a day, then three, then a week. Misses come back later today. Two clean recalls in a
          row and a lesson is mastered.
        </Txt>
        <NextButton next={next} />
        <Button title="Back to lessons" variant="secondary" onPress={() => router.replace('/train/lessons')} />
      </Screen>
    );
  }

  const lesson = session[index];
  return (
    <LessonRun
      key={`${lesson.id}:${mode}`}
      lesson={lesson}
      mode={mode}
      position={mode === 'practice' ? { at: index, of: session.length } : undefined}
      nextLesson={
        mode === 'learn'
          ? data.lessons.find((l) => l.id !== lesson.id && stageOf(l.id, data.progress, data.deck) === 'new')
          : undefined
      }
      onFinished={(clean) => {
        setResults((r) => [...r, clean]);
        if (mode === 'practice') data.reload().then(() => setIndex((i) => i + 1));
      }}
    />
  );
}

function NextButton({ next }: { next: ReturnType<typeof nextStep> }) {
  if (!next) return null;
  return next.kind === 'practice' ? (
    <Button
      title={`Next: practise ${next.ids.length} more`}
      onPress={() => router.replace({ pathname: '/train/lesson', params: { ids: next.ids.join(','), mode: 'practice' } })}
    />
  ) : (
    <Button title="Next: a new lesson" onPress={() => router.replace({ pathname: '/train/lesson', params: { ids: next.id } })} />
  );
}

type RunProps = {
  lesson: Lesson;
  mode: Mode;
  position?: { at: number; of: number };
  nextLesson?: Lesson;
  onFinished: (clean: boolean) => void;
};

/** One lesson, start to finish. Remount (change `key`) for the next. */
function LessonRun({ lesson, mode, position, nextLesson, onFinished }: RunProps) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 2 * space.md, height - 400, sizes.column)) / 8) * 8;
  const engine = useMemo(() => createEngine(), []);
  useEffect(() => () => engine.dispose(), [engine]);
  const evaluate = (fen: string) => engine.evaluate(fen, { depth: DEPTH });

  const [phase, setPhase] = useState<Phase>(mode === 'learn' ? 'replay' : 'solve');
  const [frames, setFrames] = useState<Frame[]>(() => baseFrames(lesson));
  const [frame, setFrame] = useState(0);
  const [fen, setFen] = useState(lesson.fen);
  const [lastMove, setLastMove] = useState(lesson.lastMove);
  const [arrows, setArrows] = useState<Arrow[] | undefined>();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [checking, setChecking] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [busy, setBusy] = useState(false);
  /** After the fix: the reply, and an optional follow-up that cashes in. */
  const [payoff, setPayoff] = useState<{ reply?: UciMove; follow?: UciMove; winFix?: number; collected?: string } | null>(null);
  /** The follow-up move has its own feedback and hints, separate from the main try. */
  const [followMiss, setFollowMiss] = useState<string | null>(null);
  const [followHint, setFollowHint] = useState(false);
  const [misses, setMisses] = useState(0);
  const finished = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  const clean = () => misses === 0 && hintLevel === 0;

  // The optional spoken coach reads whatever the card says now. The text is
  // always on screen, so muting it loses nothing.
  const voice = useCoachVoice();
  const spoken =
    phase === 'replay'
      ? `${frame === 0 ? `${lesson.text.setup} ` : ''}${frames[frame].text}`
      : phase === 'solve'
        ? checking
          ? ''
          : attempt
            ? attempt.message
            : hintLevel > 0
              ? hintLevel === 1
                ? lesson.text.hints[0]
                : hintLevel === 2
                  ? lesson.text.hints[1]
                  : 'Play the move the arrow shows.'
              : mode === 'learn'
                ? lesson.text.goal
                : 'Find the better move.'
        : phase === 'payoff'
          ? busy
            ? ''
            : followMiss
              ? followMiss
              : payoff?.collected
                ? payoff.collected
                : `${clean() ? 'Correct.' : 'Solved.'} ${mode === 'learn' ? lesson.text.why : ''}${payoff?.follow ? ' Now cash in. Your move.' : ''}`
          : `Lesson learned. ${lesson.text.takeaway}`;
  const { say } = voice;
  useEffect(() => {
    if (spoken) say(toSpeech(spoken));
  }, [spoken, say]);

  function show(fenNow: string, move?: { uci: string } | { from: string; to: string }) {
    setFen(fenNow);
    setLastMove(move ? ('uci' in move ? squares(move.uci) : move) : undefined);
  }

  // The engine plays the sequence on a little further while it keeps capturing
  // or checking, so the walk-through ends where the damage is done.
  useEffect(() => {
    if (mode !== 'learn' || !lesson.punish) return;
    let live = true;
    (async () => {
      const extra: Frame[] = [];
      let at = frames[frames.length - 2]?.fen;
      // A forced mate is played out to the end; anything else only while it captures or checks.
      const mating = lesson.mateAfter !== undefined && Math.abs(lesson.mateAfter) <= 3;
      const limit = mating ? 2 * Math.abs(lesson.mateAfter!) - 2 : EXTRA_PLIES;
      for (let i = 0; at && i < limit; i++) {
        const verdict = await evaluate(at).catch(() => null);
        const best = verdict?.bestMove;
        if (!best) break;
        const uci = best.from + best.to + (best.promotion ?? '');
        const next = applyUci(at, uci);
        if (!next || !(mating || next.move.captured || next.chess.inCheck())) break;
        const line = describeMove(at, uci, i % 2 === 0);
        extra.push({ fen: next.chess.fen(), move: { uci, san: next.move.san }, text: `Best play goes on: ${line[0].toLowerCase()}${line.slice(1)}` });
        at = next.chess.fen();
        if (next.chess.isGameOver()) break;
      }
      if (live && extra.length)
        setFrames((f) => {
          const summary = f[f.length - 1];
          return [...f.slice(0, -1), ...extra, { ...summary, fen: extra[extra.length - 1].fen, move: extra[extra.length - 1].move }];
        });
    })();
    return () => {
      live = false;
    };
    // Runs once per lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function goFrame(i: number) {
    const f = frames[i];
    setFrame(i);
    show(f.fen, f.move ?? (i === 0 ? lesson.lastMove : undefined));
    setArrows(f.move && i > 0 && i < frames.length - 1 ? [toArrow(f.move, i % 2 === 1 ? 'default' : 'alt')] : undefined);
  }

  function rewind() {
    setPhase('solve');
    setArrows(undefined);
    setAttempt(null);
    show(lesson.fen, lesson.lastMove);
  }

  async function onMove(move: BoardMove) {
    if (checking) return;
    const uci = uciOf(move);
    if (phase === 'payoff' && payoff?.follow) return onFollow(uci);
    if (phase !== 'solve' || attempt) return;
    const trial = applyUci(lesson.fen, uci);
    if (!trial) return;
    show(trial.chess.fen(), { uci });
    setChecking(true);
    const verdict = await judgeAttempt(lesson, uci, evaluate).catch(() => null);
    setChecking(false);
    if (!verdict) return rewind();
    setAttempt(verdict);
    if (verdict.kind === 'best' || (verdict.kind === 'alternative' && mode === 'practice')) return solved(trial.chess.fen(), verdict);
    if (verdict.kind === 'alternative') return; // learn: welcome it, then ask for the lesson move
    setMisses((n) => n + 1);
    if (verdict.reply) setArrows([toArrow(verdict.reply, 'alt')]);
  }

  function undo() {
    setAttempt(null);
    setArrows(hintLevel >= 3 ? [toArrow(lesson.best, 'green')] : undefined);
    show(lesson.fen, lesson.lastMove);
  }

  /** The fix is on the board: play the reply, then see if there's something to collect. */
  async function solved(fenAfter: string, verdict: Attempt) {
    setPhase('payoff');
    setArrows(undefined);
    setBusy(true);
    try {
      const after = applyUci(lesson.fen, verdict.move.uci);
      if (!after || after.chess.isGameOver()) {
        setPayoff({ winFix: after?.chess.isCheckmate() ? 100 : 50 });
        return;
      }
      const first = await evaluate(fenAfter);
      const replyUci = first.bestMove ? first.bestMove.from + first.bestMove.to + (first.bestMove.promotion ?? '') : undefined;
      const replied = replyUci ? applyUci(fenAfter, replyUci) : null;
      if (!replied) {
        setPayoff({ winFix: winPercentFor(lesson.color, { cp: first.scoreCp, mate: first.mateIn }) });
        return;
      }
      const reply = { uci: replyUci!, san: replied.move.san };
      await new Promise((r) => later(() => r(null), REPLY_MS));
      show(replied.chess.fen(), reply);
      const second = await evaluate(replied.chess.fen());
      const winFix = winPercentFor(lesson.color, { cp: second.scoreCp, mate: second.mateIn });
      const followUci = second.bestMove ? second.bestMove.from + second.bestMove.to + (second.bestMove.promotion ?? '') : undefined;
      const followed = followUci ? applyUci(replied.chess.fen(), followUci) : null;
      // Only ask for a second move when it visibly cashes in: mate, or material won.
      const cashes =
        followed && (followed.chess.isCheckmate() || materialWonBy(replied.chess.fen(), followUci!) >= 2);
      setPayoff({ reply, winFix, follow: cashes ? { uci: followUci!, san: followed!.move.san } : undefined });
    } finally {
      setBusy(false);
    }
  }

  function onFollow(uci: string) {
    const follow = payoff!.follow!;
    const here = fen;
    const tried = applyUci(here, uci);
    if (!tried) return;
    const ok = uci.slice(0, 4) === follow.uci.slice(0, 4) || tried.chess.isCheckmate() ||
      materialWonBy(here, uci) >= materialWonBy(here, follow.uci);
    if (!ok) {
      setFollowMiss(`${tried.move.san} doesn’t cash in. Look for a capture that wins material, or a mate.`);
      if (hintLevel === 0) setHintLevel(1);
      return;
    }
    show(tried.chess.fen(), { uci });
    setFollowMiss(null);
    setArrows(undefined);
    setPayoff({ ...payoff!, follow: undefined, collected: describeMove(here, uci, true) });
  }

  function hint() {
    const level = Math.min(3, hintLevel + 1);
    setHintLevel(level);
    if (phase === 'payoff' && payoff?.follow) {
      setFollowHint(true);
      setArrows([toArrow(payoff.follow, 'green')]);
      return;
    }
    if (level === 3) setArrows([toArrow(lesson.best, 'green')]);
  }

  async function finish() {
    if (finished.current) return;
    finished.current = true;
    const ok = clean();
    if (mode === 'learn') {
      setPhase('recap');
      await markLearned(lesson.id);
    } else {
      // Saved before moving on, so the next screen counts this one.
      await Promise.all([recordReview(lesson.id, ok), markPracticed(lesson.id, ok)]);
    }
    await logActivity('own-mistake');
    onFinished(ok);
  }

  const stepIndex = LEARN_PHASES.indexOf(phase);
  const solving = phase === 'solve' && !attempt && !checking;
  const followPending = phase === 'payoff' && !!payoff?.follow;
  const highlights = phase === 'solve' && hintLevel === 2 ? [lesson.best.uci.slice(0, 2)] : undefined;
  const unit = UNIT_INFO[lesson.unit];

  return (
    <BoardScreen>
      <Stack.Screen options={{ title: mode === 'learn' ? unit.title : 'Practice' }} />
      <Column>
        <View style={styles.head}>
          <View style={styles.cell}>
            <StepBar
              total={position ? position.of : LEARN_PHASES.length}
              done={position ? position.at : stepIndex + (phase === 'recap' ? 1 : 0)}
              testID="lesson-progress"
            />
          </View>
          {voice.available && voice.enabled && (
            <>
              <IconButton icon="replay" label="Replay the coach" onPress={voice.replay} testID="lesson-replay" />
              <IconButton icon="sound" label="Mute the coach" role="switch" on onPress={() => voice.setEnabled(false)} testID="lesson-voice" />
            </>
          )}
          {voice.available && !voice.enabled && (
            <Chip title="Read it aloud" onPress={() => voice.setEnabled(true)} testID="lesson-voice" />
          )}
        </View>
      </Column>

      <Chessboard
        fen={fen}
        size={size}
        orientation={lesson.color}
        playerColor={lesson.color}
        disabled={!(solving || (followPending && !busy))}
        lastMove={lastMove}
        onMove={onMove}
        hints={arrows}
        highlights={highlights}
      />

      <Column>
        {phase === 'replay' && (
          <>
            <Card>
              {frame === 0 && <Txt color={theme.textDim}>{lesson.text.setup}</Txt>}
              <Txt variant={frame === frames.length - 1 ? 'body' : 'coach'} testID="lesson-happened">
                {frames[frame].text}
              </Txt>
              {frame === frames.length - 1 && (
                <ChancesSwing before={lesson.winBefore} after={lesson.winAfter} beforeLabel="Before" afterLabel={`After ${lesson.played.san}`} />
              )}
            </Card>
            <View style={styles.row}>
              {frame > 0 && (
                <View style={styles.cell}>
                  <Button title="Back" variant="secondary" onPress={() => goFrame(frame - 1)} />
                </View>
              )}
              <View style={styles.cell}>
                {frame < frames.length - 1 ? (
                  <Button title={frame === 0 ? 'Show me what happened' : 'Next'} onPress={() => goFrame(frame + 1)} />
                ) : (
                  <Button title="Let me fix it" onPress={rewind} />
                )}
              </View>
            </View>
          </>
        )}

        {phase === 'solve' && (
          <>
            <Card style={(attempt?.kind === 'worse' || attempt?.kind === 'game-move') && styles.wrong}>
              {!attempt && !checking && (
                <>
                  <Txt variant="coach" testID="lesson-prompt">
                    {mode === 'learn' ? lesson.text.goal : `From your game against ${lesson.opponent}. Find the better move.`}
                  </Txt>
                  {mode === 'practice' && (
                    <Txt color={theme.textDim}>
                      You played {lesson.played.san} here. {lesson.color === 'w' ? 'White' : 'Black'} to move.
                    </Txt>
                  )}
                </>
              )}
              {checking && <Txt variant="coach">Checking that move…</Txt>}
              {attempt && (
                <Txt variant="heading" color={attempt.kind === 'alternative' ? theme.accent : theme.text} testID="lesson-feedback">
                  {attempt.message}
                </Txt>
              )}
              {hintLevel >= 1 && <Txt color={theme.lesson}>Hint: {lesson.text.hints[0]}</Txt>}
              {hintLevel >= 2 && <Txt color={theme.lesson}>{lesson.text.hints[1]}</Txt>}
              {hintLevel >= 3 && <Txt color={theme.lesson}>The arrow shows the move. Play it to carry on.</Txt>}
            </Card>
            <View style={styles.row}>
              {hintLevel < 3 && !checking && (
                <View style={styles.cell}>
                  <Button title={hintLevel === 0 ? 'Hint' : 'Another hint'} variant="secondary" onPress={hint} />
                </View>
              )}
              {attempt && (
                <View style={styles.cell}>
                  <Button title="Try again" onPress={undo} />
                </View>
              )}
            </View>
          </>
        )}

        {phase === 'payoff' && (
          <>
            <Card style={followPending && followMiss ? styles.wrong : styles.right}>
              <Txt variant="title" color={theme.correct}>
                {clean() ? 'You found it' : 'Solved'}
              </Txt>
              {attempt?.kind === 'alternative' && (
                <Txt>{attempt.move.san} works: it keeps your position about as good as the engine’s choice.</Txt>
              )}
              {mode === 'learn' && <Txt>{lesson.text.why}</Txt>}
              {busy && <Txt color={theme.textDim}>Your opponent is replying…</Txt>}
              {!busy && payoff?.reply && (
                <Txt testID="lesson-reply">
                  You played {attempt?.move.san ?? lesson.best.san}. Their best reply is {payoff.reply.san}.
                  {payoff.follow ? ' Now cash in. Your move.' : ''}
                </Txt>
              )}
              {followPending && followMiss && (
                <Txt variant="heading" testID="lesson-follow-feedback">
                  {followMiss}
                </Txt>
              )}
              {followPending && followHint && <Txt color={theme.lesson}>The arrow shows the move. Play it to carry on.</Txt>}
              {payoff?.collected && <Txt testID="lesson-collected">{payoff.collected} That’s what the fix was for.</Txt>}
            </Card>
            {followPending && !followHint && <Button title="Hint" variant="secondary" onPress={hint} />}
            {!busy && !followPending && (
              <Button
                title={mode === 'learn' ? 'See the recap' : position && position.at + 1 === position.of ? 'Finish' : 'Next position'}
                onPress={finish}
              />
            )}
          </>
        )}

        {phase === 'recap' && (
          <>
            <Card>
              <Burst />
              <Txt variant="title">Lesson learned</Txt>
              <Txt variant="label" color={theme.accent}>
                +{POINTS.learn} points
              </Txt>
              <Txt testID="lesson-recap">
                In the game, {lesson.played.san} left you at {Math.round(lesson.winAfter)}%. {lesson.best.san} keeps you near{' '}
                {Math.round(payoff?.winFix ?? lesson.winBefore)}%.
              </Txt>
              <ChancesSwing
                before={payoff?.winFix ?? lesson.winBefore}
                after={lesson.winAfter}
                beforeLabel="With the fix"
                afterLabel="Your game"
              />
              <Txt variant="coach">Next game: {lesson.text.takeaway}</Txt>
            </Card>
            <Button
              title="Practise it from memory"
              onPress={() => router.replace({ pathname: '/train/lesson', params: { ids: lesson.id, mode: 'practice' } })}
            />
            {nextLesson && (
              <Button
                title="Next lesson"
                variant="secondary"
                onPress={() => router.replace({ pathname: '/train/lesson', params: { ids: nextLesson.id } })}
              />
            )}
            <View style={styles.row}>
              <View style={styles.cell}>
                <Button title="See the game" variant="quiet" onPress={() => router.push(`/game/${lesson.gameId}`)} />
              </View>
              <View style={styles.cell}>
                <Button title="All lessons" variant="quiet" onPress={() => router.replace('/train/lessons')} />
              </View>
            </View>
          </>
        )}
      </Column>
    </BoardScreen>
  );
}

/** Before, your move, the punishing reply, then the summary. Engine moves may be added after the reply. */
function baseFrames(lesson: Lesson): Frame[] {
  const frames: Frame[] = [{ fen: lesson.fen, text: `You played ${lesson.played.san} here. Let’s see what it allowed.` }];
  frames.push({ fen: lesson.fenAfterPlayed, move: lesson.played, text: describeMove(lesson.fen, lesson.played.uci, true) });
  let last = frames[1];
  if (lesson.punish) {
    const after = applyUci(lesson.fenAfterPlayed, lesson.punish.uci);
    if (after) {
      last = { fen: after.chess.fen(), move: lesson.punish, text: describeMove(lesson.fenAfterPlayed, lesson.punish.uci, false) };
      frames.push(last);
    }
  }
  frames.push({ fen: last.fen, move: last.move, text: lesson.text.happened });
  return frames;
}

const styles = StyleSheet.create({
  score: { alignItems: 'center', paddingTop: space.xl },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrong: { backgroundColor: theme.tint.incorrect },
  right: { backgroundColor: theme.tint.correct },
  row: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1 },
});
