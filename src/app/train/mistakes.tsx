import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button } from '../../components/Button';
import { StepBar } from '../../components/LessonBits';
import { PuzzleBoard } from '../../components/PuzzleBoard';
import { BoardScreen, Column, Empty } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { explainMove } from '../../lib/analysis/explain';
import { makeJudge } from '../../lib/analysis/judge';
import { gameMoveAgain } from '../../lib/coach/script';
import type { AnalysedMove } from '../../lib/analysis/types';
import { LEAK_INFO } from '../../lib/coach/advice';
import type { LeakKey } from '../../lib/coach/profile';
import { useCoachData } from '../../lib/coach/useCoachData';
import { createEngine } from '../../lib/engine';
import { logActivity } from '../../lib/train/log';
import { loadDeck, queue, recordReview, type Deck } from '../../lib/train/srs';
import { space, theme } from '../../lib/theme';

const SESSION = 10;

type Item = { id: string; gameId: string; move: AnalysedMove; opponent: string };

/** Your own mistakes, replayed as puzzles: find the move you should have played. */
export default function OwnMistakes() {
  const { leak } = useLocalSearchParams<{ leak?: LeakKey }>();
  const { loading, games, analyses, profile } = useCoachData();
  const [deck, setDeck] = useState<Deck | null>(null);
  useEffect(() => {
    loadDeck().then(setDeck);
  }, []);

  const engine = useMemo(() => createEngine(), []);
  useEffect(() => () => engine.dispose(), [engine]);

  // The session's puzzles are fixed once, so finishing one doesn't reshuffle the rest.
  const [session, setSession] = useState<Item[] | null>(null);
  useEffect(() => {
    if (session || loading || !deck || !profile) return;
    const leaks = leak ? profile.leaks.filter((l) => l.key === leak) : profile.leaks;
    const byId = new Map<string, Item>();
    for (const example of leaks.flatMap((l) => l.examples).sort((a, b) => b.loss - a.loss)) {
      const move = analyses.get(example.gameId)?.moves[example.ply];
      if (!move?.bestUci || move.bestUci === move.uci) continue;
      const id = `m:${example.gameId}:${example.ply}`;
      byId.set(id, {
        id,
        gameId: example.gameId,
        move,
        opponent: games.find((g) => g.id === example.gameId)?.opponent ?? 'an opponent',
      });
    }
    setSession(queue([...byId.keys()], deck).slice(0, SESSION).map((id) => byId.get(id)!));
  }, [session, loading, deck, profile, leak, analyses, games]);

  const [index, setIndex] = useState(0);
  const [outcome, setOutcome] = useState<boolean | null>(null);
  const score = useRef(0);

  if (loading || !deck) return <View />;
  if (!profile || (session && session.length === 0)) {
    return (
      <Empty
        title={profile ? 'All caught up' : 'Your mistakes, as puzzles'}
        text={
          profile
            ? 'Nothing is due right now. Mistakes you have already solved come back over the following days.'
            : 'Analyse some of your games first, and the moves you got wrong show up here to solve.'
        }
      >
        <Button title={profile ? 'Try fresh puzzles' : 'Go to your games'} onPress={() => router.replace(profile ? '/train/puzzles' : '/games')} />
      </Empty>
    );
  }
  if (!session) return <View />;

  if (index >= session.length) {
    return (
      <Empty title={`${score.current} of ${session.length} first try`} text="The ones you missed come back later today, the rest in a few days.">
        <Button
          title="Another round"
          onPress={() => {
            score.current = 0;
            setIndex(0);
            setOutcome(null);
            setSession(null);
            loadDeck().then(setDeck);
          }}
        />
        <Button title="Done" variant="secondary" onPress={() => router.back()} />
      </Empty>
    );
  }

  const item = session[index];
  const { move } = item;

  const judge = makeJudge(engine, move);

  function onDone(clean: boolean) {
    setOutcome(clean);
    if (clean) score.current++;
    recordReview(item.id, clean);
    logActivity('own-mistake');
  }

  return (
    <BoardScreen>
      <Column>
        <StepBar total={session.length} done={index} testID="puzzle-progress" />
        <Txt variant="small" color={theme.textDim}>
          {leak ? `${LEAK_INFO[leak].title}, from` : 'From'} your game against {item.opponent}
        </Txt>
      </Column>
      <PuzzleBoard
        key={item.id}
        fen={move.fenBefore}
        solution={[move.bestUci!]}
        explainTry={(uci) => (uci.slice(0, 4) === move.uci.slice(0, 4) ? gameMoveAgain(move) : undefined)}
        prompt={`You played ${move.san} here. Find something better.`}
        judge={judge}
        onDone={onDone}
        reservedHeight={380}
      />
      {outcome !== null && (
        <Column>
          <Txt color={theme.textDim}>{explainMove(move)}</Txt>
          <View style={styles.row}>
            <View style={styles.cell}>
              <Button title="See the game" variant="secondary" onPress={() => router.push(`/game/${item.gameId}`)} />
            </View>
            <View style={styles.cell}>
              <Button
                title={index + 1 === session.length ? 'Finish' : 'Next'}
                onPress={() => {
                  setOutcome(null);
                  setIndex(index + 1);
                }}
              />
            </View>
          </View>
        </Column>
      )}
    </BoardScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1 },
});
