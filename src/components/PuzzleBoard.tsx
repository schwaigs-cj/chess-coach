import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Chess, type Color } from 'chess.js';
import { Button } from './Button';
import { Chessboard, type BoardMove } from './Chessboard';
import type { Arrow } from './BoardArrows';
import { CoachBubble, type CoachTone } from './CoachBubble';
import { explainSolution, explainStep, explainWrong, hintFor } from '../lib/train/feedback';
import { SHORT_SCREEN, size as sizes, space } from '../lib/theme';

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
  /** Called when the puzzle is over: solved, or the answer shown. A wrong try calls `onDone` but isn't the end. */
  onEnd?: () => void;
  reservedHeight?: number;
};

const uciOf = (move: { from: string; to: string; promotion?: string }) => move.from + move.to + (move.promotion ?? '');

/** One puzzle. Remount (change `key`) for the next. */
export function PuzzleBoard({ fen, solution, lastMove, prompt, judge, explainTry, onDone, onEnd, reservedHeight = 300 }: Props) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 2 * space.md, height - reservedHeight, sizes.column)) / 8) * 8;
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
    onEnd?.();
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
    setNote(explainStep(from, uci));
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
  const side = `You’re playing ${userColor === 'w' ? 'White' : 'Black'}.`;
  const bubble = ((): { text: string; label?: string; tone: CoachTone } => {
    if (state === 'solved') return { text: note, label: mistakes.current === 0 ? 'You found it' : 'Solved', tone: 'correct' };
    if (state === 'revealed') return { text: note, label: 'The best move', tone: 'correct' };
    if (state === 'wrong') return { text: note, label: 'Not quite', tone: 'incorrect' };
    if (hintSquare) return { text: note, label: 'Hint', tone: 'hint' };
    // Mid-puzzle the note is about the move just played, so it stays up while the reply comes in.
    if (note !== '' && step + 1 < solution.length) return { text: note, label: 'Good move', tone: 'correct' };
    if (note !== '') return { text: `${note} What’s next?`, label: 'Good move', tone: 'correct' };
    return { text: `${prompt} ${side}`, tone: 'neutral' };
  })();
  const checking = state === 'checking' && note === '';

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
      <View style={[styles.panel, { width: Math.min(width - 2 * space.md, sizes.column) }]}>
        <CoachBubble {...(checking ? { text: 'Let me check that move…' } : bubble)} compact={height < SHORT_SCREEN} testID="puzzle-status" />
        {!done && (
          <View style={styles.row}>
            <View style={styles.cell}>
              <Button title="Show me" variant="quiet" onPress={reveal} testID="puzzle-reveal" />
            </View>
            <View style={styles.cell}>
              <Button title="Hint" variant="secondary" onPress={showHint} disabled={!!hintSquare} testID="puzzle-hint" />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.lg },
  panel: { gap: space.lg },
  row: { flexDirection: 'row', gap: space.md },
  cell: { flex: 1 },
});
