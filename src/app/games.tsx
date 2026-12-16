import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Button } from '../components/Button';
import { getAllGames } from '../lib/gameStore';
import { SOURCE_NAME, type ImportedGame } from '../lib/import';
import { theme } from '../lib/theme';

const RESULT = {
  win: { label: 'W', color: theme.accent },
  loss: { label: 'L', color: theme.danger },
  draw: { label: 'D', color: '#8b8987' },
} as const;

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function GameRow({ game }: { game: ImportedGame }) {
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
    </Pressable>
  );
}

export default function Games() {
  const [games, setGames] = useState<ImportedGame[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      getAllGames().then(setGames);
    }, []),
  );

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
      renderItem={({ item }) => <GameRow game={item} />}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<Text style={styles.count}>{games.length} games</Text>}
      initialNumToRender={20}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  empty: { alignItems: 'center', gap: 16, paddingTop: 48 },
  emptyText: { color: theme.textDim, fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 360 },
  list: { padding: 12, gap: 8, width: '100%', maxWidth: 640, alignSelf: 'center' },
  count: { color: theme.textDim, fontSize: 14, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.panel, borderRadius: 10, padding: 12 },
  badge: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  rowText: { flex: 1, gap: 2 },
  opponent: { color: theme.text, fontSize: 16, fontWeight: '700' },
  detail: { color: theme.textDim, fontSize: 13 },
});
