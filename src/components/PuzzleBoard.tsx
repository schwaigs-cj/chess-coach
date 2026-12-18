import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chess, type Color } from 'chess.js';
import { Button } from './Button';
import { Chessboard, type BoardMove } from './Chessboard';
import type { Arrow } from './BoardArrows';
import { describeMove } from '../lib/lessons/lesson';
import { explainSolution, explainWrong, hintFor } from '../lib/train/feedback';
import { theme } from '../lib/theme';

type Props = {
  fen: string;
  /** Moves in UCI form, alternating: yours, the reply, yours… */
  solution: string[];
  /** The move that led to this position, to highlight. */
  lastMove?: { from: string; to: string };
  prompt: string;
  /**
   * Second opinion on a move that isn't the listed one: resolve true to accept
   * it. Only consulted for single-move puzzles.
   */
  judge?: (fenAfter: string) => Promise<boolean>;
  /**
   * A better explanation for a wrong try than the board alone can give, e.g.
   * the engine's verdict when the player repeats their game move.
   */
  explainTry?: (uci: string) => string | undefined;
  /** Called once, as soon as the outcome is known. `clean` = no wrong tries, no reveal. */
  onDone: (clean: boolean) => void;
  reservedHeight?: number;
};

const uciOf = (move: { from: string; to: string; promotion?: string }) => move.from + move.to + (move.promotion ?? '');

/** One puzzle. Remount (change `key`) for the next. */
export function PuzzleBoard({ fen, solution, lastMove, prompt, judge, explainTry, onDone, reservedHeight = 300 }: Props) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 24, height - reservedHeight, 560)) / 8) * 8;
  const userColor = fen.split(' ')[1] as Color;

  const [position, setPosition] = useState(fen);
  const [step, setStep] = useState(0);
  const [played, setPlayed] = useState(lastMove);
  const [state, setState] = useState<'solving' | 'checking' | 'wrong' | 'solved' | 'revealed'>('solving');
  const [hint, setHint] = useState<Arrow[] | undefined>();
  /** The first hint: the square of the piece to move. */
  const [hintSquare, setHintSquare] = useState<string | undefined>();
  /** Why the last try was right or wrong, in a sentence or two. */
  const [note, setNote] = useState('');
  /** Every move played so far, the solver's and the replies, for the closing summary. */
  const line = useRef<string[]>([]);
  const mistakes = useRef(0);
  const reported = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  function finish(clean: boolean, as: 'solved' | 'revealed') {
    setState(as);
    if (reported.current) return;
    reported.current = true;
    onDone(clean);
  }

  function apply(from: string, uci: string) {
    const chess = new Chess(from);
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    setPosition(chess.fen());
    setPlayed(move);
    return chess;
  }

  /** Accepts the user's move, then plays the reply or ends the puzzle. */
  function advance(from: string, uci: string, at: number) {
    const after = apply(from, uci);
    line.current.push(uci);
    setHintSquare(undefined);
    const next = at + 1;
    if (next >= solution.length || after.isGameOver()) {
      setNote(explainSolution(fen, line.current));
      return finish(mistakes.current === 0, 'solved');
    }
    setNote(describeMove(from, uci, true));
    setState('checking');
    later(() => {
      line.current.push(solution[next]);
      const replied = apply(after.fen(), solution[next]);
      setPosition(replied.fen());
      setStep(next + 1);
      if (next + 1 >= solution.length) finish(mistakes.current === 0, 'solved');
      else setState('solving');
    }, 450);
  }

  function reject(uci: string) {
    setNote(explainTry?.(uci) ?? explainWrong(position, uci));
    mistakes.current++;
    setState('wrong');
    // Failing is known at the first wrong try; report it so it gets rescheduled.
    if (!reported.current) {
      reported.current = true;
      onDone(false);
    }
  }

  async function onMove(move: BoardMove) {
    if (state !== 'solving' && state !== 'wrong') return;
    setHint(undefined);
    const uci = uciOf(move);
    const expected = solution[step];
    // Promotion defaults to a queen on the board, so compare without it too.
    if (uci === expected || uci.slice(0, 4) === expected) return advance(position, expected, step);

    const trial = new Chess(position);
    try {
      trial.move(move);
    } catch {
      return;
    }
    // Any checkmate is as good as the listed one.
    if (trial.isCheckmate()) return advance(position, uci, solution.length);
    if (judge && solution.length === 1) {
      setState('checking');
      if (await judge(trial.fen())) return advance(position, uci, step);
    }
    reject(uci);
  }

  function showHint() {
    mistakes.current++;
    const expected = solution[step];
    setHintSquare(expected.slice(0, 2));
    setNote(hintFor(position, expected));
  }

  function reveal() {
    mistakes.current++;
    const expected = solution[step];
    setHint([{ from: expected.slice(0, 2), to: expected.slice(2, 4), tone: 'green' } as Arrow]);
    setHintSquare(undefined);
    setNote(explainSolution(position, solution.slice(step)));
    finish(false, 'revealed');
  }

  const done = state === 'solved' || state === 'revealed';
  const message =
    state === 'solved'
      ? mistakes.current === 0
        ? 'Correct!'
        : 'Solved.'
      : state === 'revealed'
        ? 'The move is shown on the board.'
        : state === 'wrong'
          ? 'Not that one. Try again.'
          : state === 'checking'
            ? '…'
            : prompt;

  return (
    <View style={styles.wrap}>
      <Chessboard
        fen={position}
        size={size}
        orientation={userColor}
        playerColor={userColor}
        disabled={done || state === 'checking'}
        lastMove={played}
        onMove={onMove}
        hints={hint}
        highlights={hintSquare ? [hintSquare] : undefined}
      />
      <View style={[styles.panel, { width: size }]}>
        <Text
          style={[styles.message, state === 'solved' && styles.good, state === 'wrong' && styles.bad]}
          testID="puzzle-status"
        >
          {message}
        </Text>
        {note !== '' && (
          <Text style={styles.note} testID="puzzle-note">
            {note}
          </Text>
        )}
        {!done && (
          <Text style={styles.dim}>{userColor === 'w' ? 'White' : 'Black'} to move.</Text>
        )}
        {!done && (
          <View style={styles.row}>
            {!hintSquare && (
              <View style={styles.cell}>
                <Button title="Hint" variant="secondary" onPress={showHint} />
              </View>
            )}
            <View style={styles.cell}>
              <Button title="Show the answer" variant="secondary" onPress={reveal} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  panel: { gap: 8 },
  message: { color: theme.text, fontSize: 18, fontWeight: '700' },
  good: { color: theme.accent },
  bad: { color: theme.danger },
  dim: { color: theme.textDim, fontSize: 14 },
  note: { color: theme.text, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 8 },
  cell: { flex: 1 },
});
