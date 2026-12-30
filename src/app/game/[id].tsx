import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chessboard } from '../../components/Chessboard';
import { CoachBubble } from '../../components/CoachBubble';
import { Icon } from '../../components/Icon';
import { KeyMoment, type MomentResult } from '../../components/KeyMoment';
import { Burst, Meter, StepBar } from '../../components/LessonBits';
import { Txt } from '../../components/Txt';
import { analysisAvailable } from '../../lib/analysis/queue';
import type { GameAnalysis } from '../../lib/analysis/types';
import { hadMistakes, pickHighlights, pickMoments } from '../../lib/coach/moments';
import { momentCopy } from '../../lib/coach/plain';
import { toSpeech } from '../../lib/coach/script';
import { logReviewed, useReviewGame } from '../../lib/coach/useReviewGame';
import { useCoachVoice } from '../../lib/coach/voice';
import { createEngine } from '../../lib/engine';
import type { ImportedGame } from '../../lib/import';
import type { Lesson } from '../../lib/lessons/lesson';
import { logActivity } from '../../lib/train/log';
import { size, space, theme } from '../../lib/theme';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/games'));

/** Reviewing a game with the coach: its key moments one at a time, then what to remember. */
export default function GameReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { game, analysis, failed, progress } = useReviewGame(id);
  const insets = useSafeAreaInsets();
  const voice = useCoachVoice();
  const { say } = voice;
  const speak = useMemo(() => (text: string) => say(toSpeech(text)), [say]);

  const moments = useMemo(() => (game && analysis ? pickMoments(game, analysis) : []), [game, analysis]);
  const [results, setResults] = useState<MomentResult[]>([]);
  const [at, setAt] = useState(0);
  const reviewing = !!analysis && at < moments.length;

  const engine = useMemo(() => createEngine(), []);
  useEffect(() => () => engine.dispose(), [engine]);

  const restart = () => {
    setResults([]);
    setAt(0);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ title: game ? `vs ${game.opponent}` : 'Game' }} />
      <View style={styles.header}>
        <IconButton icon="close" label="Close the review" onPress={leave} testID="close-review" />
        <View style={styles.fill}>{analysis && moments.length > 0 && <StepBar total={moments.length} done={at} testID="moment-progress" />}</View>
        {voice.available && (
          <IconButton
            icon={voice.enabled ? 'sound' : 'muted'}
            label={voice.enabled ? 'Mute the coach' : 'Turn on the coach voice'}
            role="switch"
            on={voice.enabled}
            onPress={() => voice.setEnabled(!voice.enabled)}
            testID="coach-voice"
          />
        )}
        {game && reviewing && (
          <Button title="Full game" variant="quiet" onPress={() => router.push(`/game/full/${game.id}`)} testID="full-game" />
        )}
      </View>

      {game === undefined ? null : game === null ? (
        <Message text="This game isn’t on this device. Link the account it was played on to import it." />
      ) : !analysis ? (
        <Message
          text={
            !analysisAvailable
              ? 'I can’t study games on this device.'
              : failed
                ? 'I couldn’t study this game. You can still look through the moves.'
                : 'Let me look through your game for the moments that mattered.'
          }
          progress={analysisAvailable && !failed ? (progress ?? 0) : undefined}
          game={failed || !analysisAvailable ? game : undefined}
        />
      ) : reviewing ? (
        <KeyMoment
          key={moments[at].id}
          lesson={moments[at]}
          engine={engine}
          last={at + 1 === moments.length}
          say={speak}
          onResult={(result) => {
            setResults((r) => [...r, result]);
            logActivity('own-mistake');
          }}
          onNext={() => setAt(at + 1)}
        />
      ) : moments.length > 0 ? (
        <Recap game={game} moments={moments} results={results} say={speak} onAgain={restart} />
      ) : (
        <Clean game={game} analysis={analysis} say={speak} />
      )}
    </View>
  );
}

function Message({ text, progress, game }: { text: string; progress?: number; game?: ImportedGame }) {
  return (
    <View style={styles.page}>
      <CoachBubble text={text} testID="review-message" />
      {progress !== undefined && <Meter value={progress} />}
      {game && <Button title="Full game" onPress={() => router.push(`/game/full/${game.id}`)} />}
    </View>
  );
}

function Foot({ game, onAgain }: { game: ImportedGame; onAgain?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <View style={styles.row}>
        {onAgain && (
          <View style={styles.fill}>
            <Button title="Go again" variant="quiet" onPress={onAgain} testID="review-again" />
          </View>
        )}
        <View style={styles.fill}>
          <Button title="Full game" variant="quiet" onPress={() => router.push(`/game/full/${game.id}`)} testID="full-game" />
        </View>
      </View>
      <Button title="Done" onPress={leave} testID="review-done" />
    </View>
  );
}

type RecapProps = { game: ImportedGame; moments: Lesson[]; results: MomentResult[]; say: (text: string) => void; onAgain: () => void };

/** The end of the review: how it went, and each lesson once. */
function Recap({ game, moments, results, say, onAgain }: RecapProps) {
  const found = results.filter((r) => r === 'found').length;
  const lessons = [...new Set(moments.map((m) => momentCopy(m).lesson))];
  const text =
    found === moments.length
      ? 'You fixed every one. Take these into your next game.'
      : found > 0
        ? 'Good work. Take these into your next game.'
        : 'These were hard ones. Take these into your next game.';
  useEffect(() => {
    logReviewed(game.id);
    say(text);
  }, [game.id, say, text]);

  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.page} testID="recap">
        {found > 0 && <Burst />}
        <View>
          <Txt variant="display" center testID="recap-score">
            {found} of {moments.length}
          </Txt>
          <Txt color={theme.textDim} center>
            better moves found
          </Txt>
        </View>
        <CoachBubble text={text} label="Review complete" tone="correct" />
        <Card>
          <Txt variant="label" color={theme.lesson}>
            Remember
          </Txt>
          {lessons.map((lesson) => (
            <View key={lesson} style={styles.lesson}>
              <Icon name="lesson" color={theme.lesson} />
              <Txt style={styles.fill}>{lesson}</Txt>
            </View>
          ))}
        </Card>
      </ScrollView>
      <Foot game={game} onAgain={onAgain} />
    </View>
  );
}

/** A game with nothing to fix: celebrate it, with the player's best moves on the board. */
function Clean({ game, analysis, say }: { game: ImportedGame; analysis: GameAnalysis; say: (text: string) => void }) {
  const { width, height } = useWindowDimensions();
  const highlights = useMemo(() => pickHighlights(analysis, game.userColor), [analysis, game.userColor]);
  const clean = !hadMistakes(analysis, game.userColor);
  const [at, setAt] = useState(0);
  const shown = highlights[at];
  const text = clean
    ? 'You didn’t make a single big mistake in this game.'
    : 'The big mistakes came after the game was already decided, so there’s nothing to replay.';
  useEffect(() => {
    logReviewed(game.id);
    say(text);
  }, [game.id, say, text]);
  const boardSize = Math.floor(Math.min(width - space.xxl, height * 0.4, size.column) / 8) * 8;

  return (
    <View style={styles.fill}>
      <ScrollView contentContainerStyle={styles.page} testID="clean-game">
        {clean && <Burst />}
        <CoachBubble text={text} label={clean ? 'Clean game' : 'Nothing to fix'} tone={clean ? 'correct' : 'neutral'} testID="clean-text" />
        {shown && (
          <>
            <View style={styles.center}>
              <Chessboard
                key={shown.move.ply}
                fen={shown.move.fenBefore}
                size={boardSize}
                orientation={game.userColor}
                hints={[{ from: shown.move.uci.slice(0, 2), to: shown.move.uci.slice(2, 4), tone: 'best' }]}
              />
            </View>
            <Card>
              <Txt variant="label" color={theme.correct}>
                {highlights.length > 1 ? `Your best moves, ${at + 1} of ${highlights.length}` : 'Your best move'}
              </Txt>
              <Txt variant="heading">{shown.text}</Txt>
              {highlights.length > 1 && (
                <Button title="Show another" variant="secondary" onPress={() => setAt((at + 1) % highlights.length)} />
              )}
            </Card>
          </>
        )}
      </ScrollView>
      <Foot game={game} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  fill: { flex: 1 },
  center: { alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm, minHeight: size.button },
  page: { padding: space.lg, gap: space.lg, width: '100%', maxWidth: size.column, alignSelf: 'center' },
  foot: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs, width: '100%', maxWidth: size.column, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: space.md },
  lesson: { flexDirection: 'row', gap: space.md },
});
