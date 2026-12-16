import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Button } from '../../components/Button';
import { Chessboard } from '../../components/Chessboard';
import { getGame } from '../../lib/gameStore';
import { SOURCE_NAME, type ImportedGame } from '../../lib/import';
import { theme } from '../../lib/theme';

const OUTCOME = { win: 'You won', loss: 'You lost', draw: 'Draw' } as const;

/** Step through an imported game move by move. */
export default function GameViewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 24, height - 330, 600)) / 8) * 8;

  const [game, setGame] = useState<ImportedGame | null | undefined>(undefined);
  useEffect(() => {
    getGame(id).then((g) => setGame(g ?? null));
  }, [id]);

  const moves = useMemo(() => {
    if (!game) return [];
    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      return chess.history({ verbose: true });
    } catch {
      return [];
    }
  }, [game]);

  // `ply` is how many moves have been played on the board: 0 is the start.
  const [ply, setPly] = useState(0);
  const go = (to: number) => setPly(Math.max(0, Math.min(moves.length, to)));

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1));
      else if (e.key === 'ArrowUp') setPly(0);
      else if (e.key === 'ArrowDown') setPly(moves.length);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moves.length]);

  if (game === undefined) return <View style={styles.screen} />;
  if (game === null) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>This game isn't on this device. Sync your account to import it.</Text>
      </View>
    );
  }

  const current = ply > 0 ? moves[ply - 1] : undefined;
  const fen = current?.after ?? moves[0]?.before ?? DEFAULT_POSITION;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: `vs ${game.opponent}` }} />
      <Text style={styles.side}>
        {game.opponent}
        {game.opponentRating ? ` (${game.opponentRating})` : ''}
      </Text>
      <Chessboard fen={fen} size={boardSize} orientation={game.userColor} lastMove={current} />
      <Text style={styles.side}>
        You{game.userRating ? ` (${game.userRating})` : ''} · {OUTCOME[game.result]}
      </Text>

      <View style={[styles.panel, { width: boardSize }]}>
        <View style={styles.nav}>
          {(
            [
              ['⏮', 0, 'First move'],
              ['◀', ply - 1, 'Previous move'],
              ['▶', ply + 1, 'Next move'],
              ['⏭', moves.length, 'Last move'],
            ] as const
          ).map(([label, target, name]) => (
            <Pressable key={name} onPress={() => go(target)} style={styles.navButton} accessibilityLabel={name}>
              <Text style={styles.navText}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {moves.length === 0 ? (
          <Text style={styles.body}>This game's moves couldn't be read.</Text>
        ) : (
          <View style={styles.moves}>
            {moves.map((move, i) => (
              <Pressable key={i} onPress={() => go(i + 1)} testID={i + 1 === ply ? 'current-move' : undefined}>
                <Text style={[styles.move, i + 1 === ply && styles.moveCurrent]}>
                  {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                  {move.san}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <Text style={styles.body}>
          {game.opening ?? 'Unknown opening'} · {game.timeClass} · {new Date(game.playedAt).toLocaleDateString()}
        </Text>
        <Button
          title={`Open on ${SOURCE_NAME[game.source]}`}
          variant="secondary"
          onPress={() => Linking.openURL(game.url)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 8 },
  side: { color: theme.textDim, fontSize: 14, fontWeight: '600' },
  body: { color: theme.textDim, fontSize: 14, lineHeight: 20 },
  panel: { gap: 12, marginTop: 4 },
  nav: { flexDirection: 'row', gap: 8 },
  navButton: { flex: 1, height: 44, borderRadius: 10, backgroundColor: '#45423e', alignItems: 'center', justifyContent: 'center' },
  navText: { color: theme.text, fontSize: 18 },
  moves: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  move: { color: theme.textDim, fontSize: 15, paddingVertical: 3, paddingHorizontal: 5, borderRadius: 5 },
  moveCurrent: { color: theme.text, backgroundColor: '#55524d', fontWeight: '700' },
});
