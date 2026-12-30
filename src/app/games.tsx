import { useCallback, useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button } from '../components/Button';
import { Meter } from '../components/LessonBits';
import { PositionRow } from '../components/PositionRow';
import { Empty } from '../components/Screen';
import { Txt } from '../components/Txt';
import { analysisAvailable, cancelAnalysis, useAnalysisQueue } from '../lib/analysis/queue';
import type { GameAnalysis } from '../lib/analysis/types';
import { getAllAnalyses, getAllGames } from '../lib/gameStore';
import type { ImportedGame } from '../lib/import';
import { useSyncVersion } from '../lib/import/autoSync';
import { gameScene } from '../lib/scenes/scenes';
import { size, space, theme } from '../lib/theme';

const RESULT = {
  win: { label: 'Won', color: theme.accent },
  loss: { label: 'Lost', color: theme.blunder },
  draw: { label: 'Draw', color: theme.textDim },
} as const;

const thisYear = new Date().getFullYear();
const formatDate = (ms: number) => {
  const date = new Date(ms);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: date.getFullYear() === thisYear ? undefined : 'numeric' });
};

function GameRow({ game, analysis }: { game: ImportedGame; analysis?: GameAnalysis }) {
  const slips = analysis ? analysis.counts[game.userColor].blunder + analysis.counts[game.userColor].mistake : 0;
  const result = RESULT[game.result];
  return (
    <PositionRow
      scene={gameScene(game, analysis)}
      title={game.opponent}
      detail={`${game.opening ?? 'Unknown opening'}\n${formatDate(game.playedAt)}, ${game.timeClass}, as ${game.userColor === 'w' ? 'White' : 'Black'}`}
      aside={
        <View style={styles.result}>
          <Txt variant="heading" color={result.color}>
            {result.label}
          </Txt>
          <Txt variant="small" color={theme.textDim}>
            {!analysis ? 'Not studied' : slips === 0 ? 'No mistakes' : `${slips} mistake${slips === 1 ? '' : 's'}`}
          </Txt>
        </View>
      }
      onPress={() => router.push(`/game/${game.id}`)}
      testID="game-row"
    />
  );
}

export default function Games() {
  const [games, setGames] = useState<ImportedGame[] | null>(null);
  const [analyses, setAnalyses] = useState<Map<string, GameAnalysis>>(new Map());
  const queue = useAnalysisQueue();
  const synced = useSyncVersion();

  const loadAnalyses = useCallback(
    () => getAllAnalyses().then((list) => setAnalyses(new Map(list.map((a) => [a.gameId, a])))),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      getAllGames().then(setGames);
      loadAnalyses();
    }, [loadAnalyses]),
  );
  // Pick up analyses as the background queue finishes them.
  useEffect(() => {
    if (queue.version > 0) loadAnalyses();
  }, [queue.version, loadAnalyses]);

  // Show games that arrive by themselves while the list is open.
  useEffect(() => {
    if (synced > 0) getAllGames().then(setGames);
  }, [synced]);

  const insets = useSafeAreaInsets();

  if (!games) return <View style={styles.screen} />;

  if (games.length === 0) {
    return (
      <Empty title="No games yet" text="Link your Chess.com or Lichess account and your games show up here, ready to review.">
        <Button title="Link an account" onPress={() => router.push('/accounts')} />
      </Empty>
    );
  }

  return (
    <FlatList
      data={games}
      keyExtractor={(game) => game.id}
      renderItem={({ item }) => <GameRow game={item} analysis={analyses.get(item.id)} />}
      extraData={analyses}
      contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xxl }]}
      ListHeaderComponent={
        <View style={styles.header}>
          <Txt color={theme.textDim} testID="games-count">
            {games.length === analyses.size ? `${games.length} games, all studied` : `${games.length} games, ${analyses.size} studied so far`}
          </Txt>
          {!analysisAvailable ? null : queue.remaining > 0 ? (
            <>
              <Meter value={queue.finished / (queue.finished + queue.remaining)} />
              <Txt testID="queue-status">
                Studying your games: {queue.finished} of {queue.finished + queue.remaining} done
              </Txt>
              <Button title="Stop" variant="secondary" onPress={cancelAnalysis} />
            </>
          ) : (
            <AnalyseButtons games={games} unanalysed={games.length - analyses.size} started={analyses.size > 0} />
          )}
        </View>
      }
      initialNumToRender={12}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm, width: '100%', maxWidth: size.column + space.lg * 2, alignSelf: 'center' },
  header: { gap: space.md, marginBottom: space.sm },
  result: { alignItems: 'flex-end' },
});
