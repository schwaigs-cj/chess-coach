import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Arrow } from './BoardArrows';
import { Button } from './Button';
import { Chessboard, type BoardMove } from './Chessboard';
import { CoachBubble, type CoachTone } from './CoachBubble';
import { applyUci } from '../lib/analysis/tactics';
import { engineLine } from '../lib/coach/line';
import { momentCopy, sayLine, sayWrongTry } from '../lib/coach/plain';
import type { Engine } from '../lib/engine';
import { judgeAttempt } from '../lib/lessons/attempt';
import type { Lesson } from '../lib/lessons/lesson';
import { SHORT_SCREEN, size, space, theme } from '../lib/theme';

/** Wrong tries before the coach shows the move. */
const MAX_TRIES = 2;
/** Search depth for judging a try, the same as the lessons use. */
const DEPTH = 12;
/** Moves to play out when the first reply doesn't show what went wrong. */
const LINE_MOVES = 6;
/** Room kept for the header, the coach and the buttons. */
const RESERVED = 372;

/** How a moment ended: found by the player, or shown by the coach. */
export type MomentResult = 'found' | 'shown';

type Phase =
  | { at: 'ask' }
  | { at: 'checking' | 'wrong'; uci: string; fen: string; why?: string; reply?: string }
  /** `also` = the player found a different move that is just as good. */
  | { at: 'explain'; result: MomentResult; also: boolean; beat: 0 | 1 | 2 };

const arrow = (uci: string, tone: Arrow['tone']): Arrow => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), tone });

type Props = {
  lesson: Lesson;
  engine: Engine;
  last: boolean;
  /** Says a line aloud when the coach's voice is on. */
  say: (text: string) => void;
  onResult: (result: MomentResult) => void;
  onNext: () => void;
};

/** One mistake, start to finish: try, hint, reveal, then the reason one idea at a time. Remount for the next. */
export function KeyMoment({ lesson, engine, last, say, onResult, onNext }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const short = height < SHORT_SCREEN;
  const boardSize = Math.floor(Math.max(240, Math.min(width, height - insets.top - insets.bottom - RESERVED, size.column)) / 8) * 8;

  const copy = useMemo(() => momentCopy(lesson), [lesson]);
  const [phase, setPhase] = useState<Phase>({ at: 'ask' });
  const [hint, setHint] = useState(0);
  const [tries, setTries] = useState(0);
  const [played, setPlayed] = useState<string | null>(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // When the reply alone doesn't show the damage, play a few more moves on the device.
  useEffect(() => {
    if (!copy.needsLine || !lesson.punish) return;
    let current = true;
    engineLine(engine, lesson.fenAfterPlayed, lesson.punish.uci, LINE_MOVES)
      .then((steps) => current && setPlayed(sayLine(lesson, steps)))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [copy, lesson, engine]);

  function finish(result: MomentResult, also = false) {
    setPhase({ at: 'explain', result, also, beat: 0 });
    onResult(result);
  }

  async function onMove(m: BoardMove) {
    if (phase.at !== 'ask') return;
    const uci = m.from + m.to + (m.promotion ?? '');
    const fen = applyUci(lesson.fen, uci)?.chess.fen();
    if (!fen) return;
    setPhase({ at: 'checking', uci, fen });
    const verdict = await judgeAttempt(lesson, uci, (f) => engine.evaluate(f, { depth: DEPTH })).catch(() => null);
    if (!live.current) return;
    if (!verdict) return setPhase({ at: 'ask' });
    if (verdict.kind === 'best' || verdict.kind === 'alternative') return finish('found', verdict.kind === 'alternative');
    const why =
      verdict.kind === 'game-move'
        ? { text: 'That’s the move from your game. Try something else.', shows: false }
        : sayWrongTry(lesson.fen, uci, verdict.reply?.uci, verdict.win === 0);
    setTries((n) => n + 1);
    setPhase({ at: 'wrong', uci, fen, why: why.text, reply: why.shows && verdict.kind === 'worse' ? verdict.reply?.uci : undefined });
  }

  const beat = phase.at === 'explain' ? phase.beat : null;
  const missed = copy.allowedLabel === 'What you missed';

  let bubble: { text: string; label?: string; tone: CoachTone };
  if (phase.at === 'explain') {
    const found = phase.result === 'found';
    bubble =
      phase.beat === 0
        ? {
            text: phase.also ? `Your move works too. Here’s the strongest one: ${lowerFirst(copy.better)}` : copy.better,
            label: found ? (phase.also ? 'Good move' : 'You found it') : 'The better move',
            tone: 'correct',
          }
        : phase.beat === 1
          ? { text: played ?? copy.allowed, label: copy.allowedLabel, tone: 'incorrect' }
          : { text: copy.lesson, label: 'Remember this', tone: 'lesson' };
  } else if (phase.at === 'wrong') bubble = { text: phase.why ?? '', label: 'Not quite', tone: 'incorrect' };
  else if (phase.at === 'checking') bubble = { text: 'Let me check that move…', tone: 'neutral' };
  else if (hint > 0) bubble = { text: copy.hints[hint - 1], label: 'Hint', tone: 'hint' };
  else bubble = { text: copy.ask, tone: 'neutral' };

  const spoken = phase.at === 'checking' ? '' : bubble.text;
  useEffect(() => {
    if (spoken) say(spoken);
  }, [spoken, say]);

  const best = applyUci(lesson.fen, lesson.best.uci)?.chess.fen() ?? lesson.fen;
  const board = ((): Pick<React.ComponentProps<typeof Chessboard>, 'fen' | 'lastMove' | 'hints' | 'badge' | 'highlights'> => {
    // A missed chance is shown from before the move: what you played, and what was there.
    if (beat === 1 && missed)
      return { fen: lesson.fen, lastMove: lesson.lastMove, hints: [arrow(lesson.played.uci, 'alt'), arrow(lesson.best.uci, 'green')] };
    if (beat === 1)
      return {
        fen: lesson.fenAfterPlayed,
        lastMove: arrow(lesson.played.uci, 'alt'),
        hints: lesson.punish ? [arrow(lesson.punish.uci, 'alt')] : undefined,
        badge: { square: lesson.played.uci.slice(2, 4), text: '✕', color: theme.blunder },
      };
    if (beat !== null)
      return {
        fen: best,
        lastMove: arrow(lesson.best.uci, 'green'),
        hints: [arrow(lesson.best.uci, 'green')],
        badge: { square: lesson.best.uci.slice(2, 4), text: '✓', color: theme.correct },
      };
    if (phase.at === 'wrong' || phase.at === 'checking')
      return {
        fen: phase.fen,
        lastMove: arrow(phase.uci, 'alt'),
        hints: phase.reply ? [arrow(phase.reply, 'alt')] : undefined,
        badge: phase.at === 'wrong' ? { square: phase.uci.slice(2, 4), text: '✕', color: theme.blunder } : undefined,
      };
    return {
      fen: lesson.fen,
      lastMove: lesson.lastMove,
      // The move from the game, shown as an arrow so the notation isn't needed.
      hints: hint === 0 ? [arrow(lesson.played.uci, 'default')] : undefined,
      highlights: hint === 2 ? [lesson.best.uci.slice(0, 2)] : undefined,
    };
  })();

  return (
    <View style={styles.fill}>
      <View style={styles.board}>
        <Chessboard
          {...board}
          size={boardSize}
          orientation={lesson.color}
          playerColor={lesson.color}
          disabled={phase.at !== 'ask'}
          onMove={onMove}
        />
      </View>
      <ScrollView style={styles.fill} contentContainerStyle={styles.talk}>
        <CoachBubble {...bubble} compact={short} testID="coach-text" />
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        {phase.at === 'explain' ? (
          <>
            <View style={styles.dots} accessibilityLabel={`Part ${phase.beat + 1} of 3`}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={[styles.dot, i === phase.beat && styles.dotOn]} />
              ))}
            </View>
            <Button
              testID="moment-next"
              title={
                phase.beat === 0
                  ? 'What was wrong with my move?'
                  : phase.beat === 1
                    ? 'What should I remember?'
                    : last
                      ? 'Finish review'
                      : 'Next moment'
              }
              onPress={() => (phase.beat === 2 ? onNext() : setPhase({ ...phase, beat: phase.beat === 0 ? 1 : 2 }))}
            />
          </>
        ) : phase.at === 'wrong' && tries >= MAX_TRIES ? (
          <Button testID="show-me" title="Show me the better move" onPress={() => finish('shown')} />
        ) : (
          <View style={styles.row}>
            <View style={styles.fill}>
              <Button testID="show-me" title="Show me" variant="quiet" disabled={phase.at === 'checking'} onPress={() => finish('shown')} />
            </View>
            <View style={styles.fill}>
              {phase.at === 'wrong' ? (
                <Button testID="try-again" title="Try again" onPress={() => setPhase({ at: 'ask' })} />
              ) : (
                <Button
                  testID="hint"
                  title={hint === 0 ? 'Hint' : 'Another hint'}
                  variant="secondary"
                  disabled={hint === 2 || phase.at === 'checking'}
                  onPress={() => setHint((h) => Math.min(2, h + 1))}
                />
              )}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  board: { alignItems: 'center' },
  talk: { padding: space.lg, width: '100%', maxWidth: size.column, alignSelf: 'center' },
  foot: { paddingHorizontal: space.lg, gap: space.md, width: '100%', maxWidth: size.column, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: space.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  dot: { width: size.dot, height: size.dot, borderRadius: size.dot, backgroundColor: theme.surfaceHigh },
  dotOn: { width: size.dot * 2.5, backgroundColor: theme.text },
});
