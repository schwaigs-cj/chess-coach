import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button } from '../components/Button';
import {
  analysisAvailable,
  cancelAnalysis,
  enqueueUnanalysed,
  useAnalysisQueue,
} from '../lib/analysis/queue';
import type { GameAnalysis } from '../lib/analysis/types';
import { getAllAnalyses, getAllGames } from '../lib/gameStore';
import { SOURCE_NAME, type ImportedGame } from '../lib/import';
import { theme } from '../lib/theme';

const RESULT = {
  win: { label: 'W', color: theme.accent },
  loss: { label: 'L', color: theme.danger },
  draw: { label: 'D', color: theme.textMuted },
} as const;

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function GameRow({ game, analysis }: { game: ImportedGame; analysis?: GameAnalysis }) {
  const slips = analysis ? analysis.counts[game.userColor].blunder + analysis.counts[game.userColor].mistake : 0;
  const result = RESULT[game.result];
  return (
    <Pressable
      onPress={() => router.push(`/game/${game.id}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      testID="game-row"
    >
      <View style={[styles.badge, { backgroundColor: result.color }]}>
        <Text style={styles.badgeText}>{result.label}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.opponent} numberOfLines={1}>
          vs {game.opponent}
          {game.opponentRating ? ` (${game.opponentRating})` : ''} · {game.userColor === 'w' ? 'White' : 'Black'}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {game.opening ?? 'Unknown opening'}
        </Text>
        <Text style={styles.detail} numberOfLines={1}>
          {SOURCE_NAME[game.source]} · {game.timeClass} · {formatDate(game.playedAt)}
        </Text>
      </View>
      {analysis && (
        <View style={styles.score}>
          <Text style={styles.accuracy}>{analysis.accuracy[game.userColor].toFixed(0)}%</Text>
          <Text style={styles.detail}>
            {slips === 0 ? 'clean' : `${slips} slip${slips === 1 ? '' : 's'}`}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export default function Games() {
  const [games, setGames] = useState<ImportedGame[] | null>(null);
  const [analyses, setAnalyses] = useState<Map<string, GameAnalysis>>(new Map());
  const queue = useAnalysisQueue();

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

  if (!games) return <View style={styles.screen} />;

  if (games.length === 0) {
    return (
      <View style={[styles.screen, styles.empty]}>
        <Text style={styles.emptyText}>No games yet. Link your Chess.com or Lichess account to import them.</Text>
        <Button title="Link an account" onPress={() => router.push('/accounts')} />
      </View>
    );
  }

  return (
    <FlatList
      data={games}
      keyExtractor={(game) => game.id}
      renderItem={({ item }) => <GameRow game={item} analysis={analyses.get(item.id)} />}
      extraData={analyses}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.count} testID="games-count">
            {games.length} games · {analyses.size} analysed
          </Text>
          {!analysisAvailable ? null : queue.remaining > 0 ? (
            <>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { width: `${(queue.finished / (queue.finished + queue.remaining)) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.count} testID="queue-status">
                Analysing… {queue.finished} of {queue.finished + queue.remaining} done
              </Text>
              <Button title="Stop" variant="secondary" onPress={cancelAnalysis} />
            </>
          ) : analyses.size < games.length ? (
            <Button
              title={`Analyse ${games.length - analyses.size} unanalysed games`}
              onPress={() => enqueueUnanalysed(games.map((g) => g.id))}
            />
          ) : null}
        </View>
      }
      initialNumToRender={20}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  empty: { alignItems: 'center', gap: 16, paddingTop: 48 },
  emptyText: { color: theme.textDim, fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 360 },
  list: { padding: 12, gap: 8, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { gap: 10, marginBottom: 4 },
  count: { color: theme.textDim, fontSize: 14 },
  track: { height: 8, borderRadius: 4, backgroundColor: theme.surface, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: theme.accent },
  score: { alignItems: 'flex-end' },
  accuracy: { color: theme.text, fontSize: 17, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.panel, borderRadius: 10, padding: 12 },
  badge: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: theme.ink, fontSize: 16, fontWeight: '800' },
  rowText: { flex: 1, gap: 2 },
  opponent: { color: theme.text, fontSize: 16, fontWeight: '700' },
  detail: { color: theme.textDim, fontSize: 13 },
});
