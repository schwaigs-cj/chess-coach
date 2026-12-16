import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chess } from 'chess.js';
import { Button } from '../components/Button';
import { Chessboard, type BoardMove } from '../components/Chessboard';
import { createEngine } from '../lib/engine';
import { theme } from '../lib/theme';

const PLAYER = 'w' as const;

function statusOf(chess: Chess, thinking: boolean) {
  if (chess.isCheckmate()) return chess.turn() === PLAYER ? 'Checkmate. The bot wins.' : 'Checkmate. You win!';
  if (chess.isStalemate()) return 'Draw by stalemate.';
  if (chess.isDraw()) return 'Draw.';
  if (thinking) return 'Bot is thinking…';
  return chess.isCheck() ? 'Check! Your move.' : 'Your move.';
}

export default function Play() {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 24, height - 300, 600)) / 8) * 8;

  const engine = useMemo(createEngine, []);
  useEffect(() => () => engine.dispose(), [engine]);

  // The game object is the source of truth; `fen` drives rendering.
  const game = useRef(new Chess());
  const [fen, setFen] = useState(game.current.fen());
  const [thinking, setThinking] = useState(false);

  const chess = game.current;
  const history = chess.history({ verbose: true });
  const last = history[history.length - 1];

  useEffect(() => {
    if (chess.turn() === PLAYER || chess.isGameOver()) return;
    let cancelled = false;
    setThinking(true);
    engine.bestMove(fen).then((move) => {
      if (cancelled) return;
      if (move) chess.move(move);
      setThinking(false);
      setFen(chess.fen());
    });
    return () => {
      cancelled = true;
    };
  }, [fen, engine, chess]);

  function onMove(move: BoardMove) {
    chess.move(move);
    setFen(chess.fen());
  }

  function newGame() {
    chess.reset();
    setThinking(false);
    setFen(chess.fen());
  }

  function takeBack() {
    // Undo the bot's reply and the player's move, so it is the player's turn again.
    chess.undo();
    if (chess.turn() !== PLAYER) chess.undo();
    setThinking(false);
    setFen(chess.fen());
  }

  const moveText = history
    .map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san))
    .join(' ');

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.side}>{engine.name}</Text>
      <Chessboard
        fen={fen}
        size={boardSize}
        orientation={PLAYER}
        playerColor={thinking ? undefined : PLAYER}
        lastMove={last}
        onMove={onMove}
      />
      <Text style={styles.side}>You</Text>
      <View style={[styles.panel, { width: boardSize }]}>
        <Text style={styles.status} testID="status">
          {statusOf(chess, thinking)}
        </Text>
        <Text style={styles.moves} testID="moves">
          {moveText || 'No moves yet.'}
        </Text>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button title="Take back" variant="secondary" onPress={takeBack} disabled={history.length === 0 || thinking} />
          </View>
          <View style={styles.action}>
            <Button title="New game" variant="secondary" onPress={newGame} />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 8 },
  side: { color: theme.textDim, fontSize: 14, fontWeight: '600', alignSelf: 'center' },
  panel: { gap: 10, marginTop: 4 },
  status: { color: theme.text, fontSize: 18, fontWeight: '700' },
  moves: { color: theme.textDim, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});
