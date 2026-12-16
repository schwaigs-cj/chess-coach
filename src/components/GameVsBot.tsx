import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chess, type Color } from 'chess.js';
import { Button } from './Button';
import { Chessboard, type BoardMove } from './Chessboard';
import { createEngine } from '../lib/engine';
import type { GameResult } from '../lib/placement';
import { theme } from '../lib/theme';

type Props = {
  playerColor: Color;
  botElo: number;
  /** Rated games can't be taken back. */
  rated?: boolean;
  /** Vertical space the parent needs around the board. */
  reservedHeight?: number;
  onGameOver?: (outcome: { result: GameResult; pgn: string }) => void;
};

/** How long the bot waits before replying, so its move never lands instantly. */
const BOT_PAUSE_MS = 550;

/** One game against the bot. Remount (change `key`) to start another. */
export function GameVsBot({ playerColor, botElo, rated, reservedHeight = 300, onGameOver }: Props) {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 24, height - reservedHeight, 600)) / 8) * 8;

  const engine = useMemo(createEngine, []);
  useEffect(() => () => engine.dispose(), [engine]);

  // The game object is the source of truth; `fen` drives rendering.
  const game = useRef(new Chess());
  const chess = game.current;
  const [fen, setFen] = useState(chess.fen());
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  const history = chess.history({ verbose: true });
  const last = history[history.length - 1];
  const over = resigned || chess.isGameOver();

  const result: GameResult | null = !over
    ? null
    : resigned
      ? 'loss'
      : chess.isCheckmate()
        ? chess.turn() === playerColor
          ? 'loss'
          : 'win'
        : 'draw';

  useEffect(() => {
    if (over || chess.turn() === playerColor) return;
    let cancelled = false;
    setThinking(true);
    const pause = new Promise((resolve) => setTimeout(resolve, BOT_PAUSE_MS));
    Promise.all([engine.bestMove(fen, { elo: botElo }), pause]).then(([move]) => {
      if (cancelled) return;
      if (move) chess.move(move);
      setThinking(false);
      setFen(chess.fen());
    });
    return () => {
      cancelled = true;
    };
  }, [fen, over, engine, chess, playerColor, botElo]);

  const reported = useRef(false);
  useEffect(() => {
    if (!result || reported.current) return;
    reported.current = true;
    onGameOver?.({ result, pgn: chess.pgn() });
  }, [result, chess, onGameOver]);

  useEffect(() => {
    if (!confirmResign) return;
    const timer = setTimeout(() => setConfirmResign(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmResign]);

  function onMove(move: BoardMove) {
    chess.move(move);
    setFen(chess.fen());
  }

  function takeBack() {
    // Undo the bot's reply and the player's move, so it is the player's turn again.
    chess.undo();
    if (chess.turn() !== playerColor) chess.undo();
    setThinking(false);
    setFen(chess.fen());
  }

  function resign() {
    if (!confirmResign) return setConfirmResign(true);
    setThinking(false);
    setResigned(true);
  }

  const status = resigned
    ? 'You resigned.'
    : chess.isCheckmate()
      ? result === 'win'
        ? 'Checkmate. You win!'
        : 'Checkmate. The bot wins.'
      : chess.isStalemate()
        ? 'Draw by stalemate.'
        : chess.isDraw()
          ? 'Draw.'
          : thinking
            ? 'Bot is thinking…'
            : chess.isCheck()
              ? 'Check! Your move.'
              : 'Your move.';

  const moveText = history.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m.san}` : m.san)).join(' ');

  return (
    <View style={styles.wrap}>
      <Text style={styles.side}>Bot · about {botElo}</Text>
      <Chessboard
        fen={fen}
        size={boardSize}
        orientation={playerColor}
        playerColor={over || thinking ? undefined : playerColor}
        lastMove={last}
        onMove={onMove}
      />
      <Text style={styles.side}>You · {playerColor === 'w' ? 'White' : 'Black'}</Text>
      <View style={[styles.panel, { width: boardSize }]}>
        <Text style={styles.status} testID="status">
          {status}
        </Text>
        <Text style={styles.moves} testID="moves" numberOfLines={3} ellipsizeMode="head">
          {moveText || 'No moves yet.'}
        </Text>
        {!over && (
          <View style={styles.actions}>
            {!rated && (
              <View style={styles.action}>
                <Button
                  title="Take back"
                  variant="secondary"
                  onPress={takeBack}
                  disabled={thinking || history.length < (playerColor === 'w' ? 1 : 2)}
                />
              </View>
            )}
            <View style={styles.action}>
              <Button title={confirmResign ? 'Tap again to resign' : 'Resign'} variant="secondary" onPress={resign} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8 },
  side: { color: theme.textDim, fontSize: 14, fontWeight: '600' },
  panel: { gap: 10, marginTop: 4 },
  status: { color: theme.text, fontSize: 18, fontWeight: '700' },
  moves: { color: theme.textDim, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});
