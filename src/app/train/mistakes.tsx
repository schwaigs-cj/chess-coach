import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Chess } from 'chess.js';
import { Button } from '../../components/Button';
import { PuzzleBoard } from '../../components/PuzzleBoard';
import { explainMove } from '../../lib/analysis/explain';
import { winPercentFor } from '../../lib/analysis/math';
import type { AnalysedMove } from '../../lib/analysis/types';
import { LEAK_INFO } from '../../lib/coach/advice';
import type { LeakKey } from '../../lib/coach/profile';
import { useCoachData } from '../../lib/coach/useCoachData';
import { createEngine } from '../../lib/engine';
import { logActivity } from '../../lib/train/log';
import { loadDeck, queue, recordReview, type Deck } from '../../lib/train/srs';
import { theme } from '../../lib/theme';

const SESSION = 10;
/** A different move still counts if it keeps this close to the engine's choice. */
const TOLERANCE = 5;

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

  if (loading || !deck) return <View style={styles.screen} />;
  if (!profile || (session && session.length === 0)) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.body}>
          {profile
            ? 'Nothing is due right now. Mistakes you have already solved come back for review over the following days.'
            : 'Analyse some of your games first, and your mistakes will show up here as puzzles.'}
        </Text>
        <Button title={profile ? 'Try fresh puzzles' : 'Go to your games'} onPress={() => router.replace(profile ? '/train/puzzles' : '/games')} />
      </View>
    );
  }
  if (!session) return <View style={styles.screen} />;

  if (index >= session.length) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.title} testID="session-score">
          {score.current} of {session.length} first try
        </Text>
        <Text style={styles.body}>The ones you missed will come back later today; the rest in a few days.</Text>
        <Button title="Another round" onPress={() => { score.current = 0; setIndex(0); setOutcome(null); setSession(null); loadDeck().then(setDeck); }} />
        <Button title="Done" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const item = session[index];
  const { move } = item;

  async function judge(fenAfter: string) {
    const after = new Chess(fenAfter);
    if (after.isCheckmate()) return true;
    if (after.isGameOver()) return move.winBefore <= 50 + TOLERANCE;
    const verdict = await engine.evaluate(fenAfter, { depth: 12 });
    const win = winPercentFor(move.color, { cp: verdict.scoreCp, mate: verdict.mateIn });
    return move.winBefore - win < TOLERANCE;
  }

  function onDone(clean: boolean) {
    setOutcome(clean);
    if (clean) score.current++;
    recordReview(item.id, clean);
    logActivity('own-mistake');
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.dim} testID="puzzle-progress">
        {index + 1} of {session.length}
        {leak ? ` · ${LEAK_INFO[leak].title}` : ''} · from your game against {item.opponent}
      </Text>
      <PuzzleBoard
        key={item.id}
        fen={move.fenBefore}
        solution={[move.bestUci!]}
        prompt={`You played ${move.san} here. Find something better.`}
        judge={judge}
        onDone={onDone}
        reservedHeight={330}
      />
      {outcome !== null && (
        <View style={styles.after}>
          <Text style={styles.body}>{explainMove(move)}</Text>
          <View style={styles.row}>
            <View style={styles.cell}>
              <Button title="See the game" variant="secondary" onPress={() => router.push(`/game/${item.gameId}`)} />
            </View>
            <View style={styles.cell}>
              <Button title={index + 1 === session.length ? 'Finish' : 'Next'} onPress={() => { setOutcome(null); setIndex(index + 1); }} />
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  center: { gap: 16, paddingTop: 48, maxWidth: 420, alignSelf: 'center' },
  title: { color: theme.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  dim: { color: theme.textDim, fontSize: 14 },
  after: { width: '100%', maxWidth: 560, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1 },
});
