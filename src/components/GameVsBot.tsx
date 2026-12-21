import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chess, type Color, type Square } from 'chess.js';
import { Button } from './Button';
import { Chessboard, type BoardMove } from './Chessboard';
import { createEngine } from '../lib/engine';
import type { GameResult } from '../lib/placement';
import { theme } from '../lib/theme';

export type TimeControl = { minutes: number; increment: number };

type Props = {
  playerColor: Color;
  botElo: number;
  /** Rated games can't be taken back. */
  rated?: boolean;
  /** Omit for a game without clocks. */
  timeControl?: TimeControl;
  /** Vertical space the parent needs around the board. */
  reservedHeight?: number;
  onGameOver?: (outcome: { result: GameResult; pgn: string }) => void;
  /** Start from this position instead of the usual one (endgame drills). */
  startFen?: string;
  /** Shown beside the bot's clock instead of its rating. */
  botLabel?: string;
  /** Told the position after every move, e.g. to offer help from there. */
  onPosition?: (fen: string) => void;
};

/** How long the bot waits before replying, so its move never lands instantly. */
const BOT_PAUSE_MS = 550;

function formatClock(ms: number) {
  const clamped = Math.max(0, ms);
  const minutes = Math.floor(clamped / 60_000);
  const seconds = (clamped % 60_000) / 1000;
  // Tenths appear for the last 20 seconds, as on the big sites.
  if (clamped < 20_000) return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`;
  return `${minutes}:${String(Math.floor(seconds)).padStart(2, '0')}`;
}

/** One game against the bot. Remount (change `key`) to start another. */
export function GameVsBot({
  playerColor,
  botElo,
  rated,
  timeControl,
  reservedHeight = 300,
  onGameOver,
  startFen,
  botLabel,
  onPosition,
}: Props) {
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 24, height - reservedHeight, 600)) / 8) * 8;
  const botColor: Color = playerColor === 'w' ? 'b' : 'w';

  const engine = useMemo(() => createEngine(), []);
  useEffect(() => () => engine.dispose(), [engine]);

  // The game object is the source of truth; `fen` drives rendering.
  const game = useRef(new Chess(startFen));
  const chess = game.current;
  const [fen, setFen] = useState(chess.fen());
  const [thinking, setThinking] = useState(false);
  const [resigned, setResigned] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [premove, setPremove] = useState<{ from: Square; to: Square } | null>(null);

  // Clocks: time left for each side as of `since`, when the current turn began.
  // They start running with the first move, not when the board appears.
  const timed = timeControl !== undefined;
  const clock = useRef({ w: (timeControl?.minutes ?? 0) * 60_000, b: (timeControl?.minutes ?? 0) * 60_000, since: 0 });
  const [now, setNow] = useState(() => Date.now());
  const [flagged, setFlagged] = useState<Color | null>(null);

  const remaining = (color: Color, at: number) => {
    const { since } = clock.current;
    const running = since > 0 && chess.turn() === color;
    return clock.current[color] - (running ? at - since : 0);
  };

  const history = chess.history({ verbose: true });
  const last = history[history.length - 1];
  const over = resigned || flagged !== null || chess.isGameOver();

  const result: GameResult | null = !over
    ? null
    : resigned || flagged === playerColor
      ? 'loss'
      : flagged === botColor
        ? 'win'
        : chess.isCheckmate()
          ? chess.turn() === playerColor
            ? 'loss'
            : 'win'
          : 'draw';

  /** Plays a move for whoever is to move, and presses their clock. */
  function play(move: { from: string; to: string; promotion?: string }) {
    const mover = chess.turn();
    try {
      chess.move(move);
    } catch {
      return false; // Not legal in this position (e.g. a premove that no longer works).
    }
    if (timed) {
      const at = Date.now();
      if (clock.current.since > 0) clock.current[mover] -= at - clock.current.since;
      clock.current[mover] += timeControl.increment * 1000;
      clock.current.since = at;
      setNow(at);
    }
    setFen(chess.fen());
    return true;
  }

  // Bot's turn.
  useEffect(() => {
    if (over || chess.turn() === playerColor) return;
    let cancelled = false;
    setThinking(true);
    const pause = new Promise((resolve) => setTimeout(resolve, BOT_PAUSE_MS));
    Promise.all([engine.bestMove(fen, { elo: botElo }), pause]).then(([move]) => {
      if (cancelled) return;
      setThinking(false);
      if (move) play(move);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, over, engine, playerColor, botElo]);

  // Player's turn with a premove waiting: play it at once if it is legal.
  useEffect(() => {
    if (!premove || over || chess.turn() !== playerColor) return;
    setPremove(null);
    const piece = chess.get(premove.from);
    const promotes = piece?.type === 'p' && (premove.to[1] === '8' || premove.to[1] === '1');
    play({ ...premove, promotion: promotes ? 'q' : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, premove, over, playerColor]);

  // Tick the clocks and watch for a flag.
  useEffect(() => {
    if (!timed || over) return;
    const timer = setInterval(() => {
      const at = Date.now();
      setNow(at);
      const side = chess.turn();
      if (remaining(side, at) <= 0) {
        clock.current[side] = 0;
        clock.current.since = 0;
        setFlagged(side);
      }
    }, 100);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, over]);

  useEffect(() => {
    if (over) setPremove(null);
  }, [over]);

  useEffect(() => {
    onPosition?.(fen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen]);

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

  function takeBack() {
    // Undo the bot's reply and the player's move, so it is the player's turn again.
    chess.undo();
    if (chess.turn() !== playerColor) chess.undo();
    setThinking(false);
    setPremove(null);
    setFen(chess.fen());
  }

  function resign() {
    if (!confirmResign) return setConfirmResign(true);
    setThinking(false);
    setResigned(true);
  }

  const status = resigned
    ? 'You resigned.'
    : flagged === playerColor
      ? 'You ran out of time.'
      : flagged === botColor
        ? 'The bot ran out of time. You win!'
        : chess.isCheckmate()
          ? result === 'win'
            ? 'Checkmate. You win!'
            : 'Checkmate. The bot wins.'
          : chess.isStalemate()
            ? 'Draw by stalemate.'
            : chess.isDraw()
              ? 'Draw.'
              : thinking
                ? premove
                  ? 'Premove set. Bot is thinking…'
                  : 'Bot is thinking…'
                : chess.isCheck()
                  ? 'Check! Your move.'
                  : 'Your move.';

  // Numbering has to allow for drills where Black moves first.
  const blackFirst = history[0]?.color === 'b';
  const moveText = history
    .map((m, i) => {
      const n = i + (blackFirst ? 1 : 0);
      return n % 2 === 0 ? `${n / 2 + 1}. ${m.san}` : i === 0 ? `1… ${m.san}` : m.san;
    })
    .join(' ');

  const sideRow = (label: string, color: Color) => {
    const left = remaining(color, now);
    const running = timed && !over && clock.current.since > 0 && chess.turn() === color;
    return (
      <View style={[styles.sideRow, { width: boardSize }]}>
        <Text style={styles.side}>{label}</Text>
        {timed && (
          <View style={[styles.clock, running && styles.clockRunning, left < 20_000 && running && styles.clockLow]}>
            <Text
              style={[styles.clockText, running && styles.clockTextRunning]}
              testID={`clock-${color === playerColor ? 'you' : 'bot'}`}
            >
              {formatClock(left)}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.wrap}>
      {sideRow(botLabel ?? `Bot · about ${botElo}`, botColor)}
      <Chessboard
        fen={fen}
        size={boardSize}
        orientation={playerColor}
        playerColor={playerColor}
        disabled={over}
        lastMove={last}
        onMove={(move: BoardMove) => play(move)}
        premove={premove}
        onPremove={setPremove}
      />
      {sideRow(`You · ${playerColor === 'w' ? 'White' : 'Black'}`, playerColor)}
      <View style={[styles.panel, { width: boardSize }]}>
        <Text style={styles.status} testID="status">
          {status}
        </Text>
        <Text style={styles.moves} testID="moves" numberOfLines={3} ellipsizeMode="head">
          {moveText || 'No moves yet.'}
        </Text>
        {!over && (
          <View style={styles.actions}>
            {!rated && !timed && (
              <View style={styles.action}>
                <Button
                  title="Take back"
                  variant="secondary"
                  onPress={takeBack}
                  disabled={thinking || !history.some((m) => m.color === playerColor)}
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
  sideRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34 },
  side: { color: theme.textDim, fontSize: 14, fontWeight: '600' },
  clock: { backgroundColor: theme.panel, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 12, minWidth: 84, alignItems: 'flex-end' },
  clockRunning: { backgroundColor: theme.text },
  clockLow: { backgroundColor: '#f0b9b1' },
  clockText: { color: theme.textDim, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  clockTextRunning: { color: theme.panel },
  panel: { gap: 10, marginTop: 4 },
  status: { color: theme.text, fontSize: 18, fontWeight: '700' },
  moves: { color: theme.textDim, fontSize: 15, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
});
