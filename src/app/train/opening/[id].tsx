import { useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Chess } from 'chess.js';
import type { Arrow } from '../../../components/BoardArrows';
import { Button } from '../../../components/Button';
import { Chessboard, type BoardMove } from '../../../components/Chessboard';
import { CoachBubble } from '../../../components/CoachBubble';
import { StepBar } from '../../../components/LessonBits';
import { BoardScreen, Column, Empty } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { useCoachData } from '../../../lib/coach/useCoachData';
import { nextOpening, OPENINGS, openingOrder, type OpeningLine } from '../../../lib/openings/library';
import { logActivity } from '../../../lib/train/log';
import { recordReview } from '../../../lib/train/srs';
import { size as sizes, space, theme } from '../../../lib/theme';

const REPLY_MS = 500;

/** Drill one opening line: you play your side from memory, the app answers. */
export default function OpeningDrillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, level } = useCoachData();
  const order = useMemo(() => openingOrder(profile?.openings ?? [], level?.rating ?? 1000).all, [profile, level]);
  // Keyed by id so moving to the next line starts fresh.
  return <OpeningDrill key={id} id={id} next={nextOpening(order, id)} />;
}

function OpeningDrill({ id, next }: { id: string; next?: OpeningLine }) {
  const line = OPENINGS.find((o) => o.id === id);
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 2 * space.md, height - 400, sizes.column)) / 8) * 8;

  // Every position and move of the line, worked out once.
  const steps = useMemo(() => {
    if (!line) return [];
    const chess = new Chess();
    return line.moves.split(' ').map((san) => {
      const before = chess.fen();
      const move = chess.move(san);
      return { before, after: chess.fen(), san, from: move.from, to: move.to, color: move.color };
    });
  }, [line]);

  // `mode` learn = moves are shown with arrows; test = from memory.
  const [mode, setMode] = useState<'learn' | 'test'>('learn');
  const [ply, setPly] = useState(0);
  const [wrong, setWrong] = useState(false);
  const [finished, setFinished] = useState(false);
  const slips = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  function restart(next: 'learn' | 'test') {
    if (timer.current) clearTimeout(timer.current);
    slips.current = 0;
    setMode(next);
    setPly(0);
    setWrong(false);
    setFinished(false);
  }

  // Play the other side's moves automatically.
  useEffect(() => {
    if (!line || finished || ply >= steps.length || steps[ply].color === line.side) return;
    timer.current = setTimeout(() => setPly((p) => p + 1), REPLY_MS);
    return () => void (timer.current && clearTimeout(timer.current));
  }, [ply, finished, line, steps]);

  useEffect(() => {
    if (!line || finished || steps.length === 0 || ply < steps.length) return;
    setFinished(true);
    if (mode === 'test') {
      recordReview(`o:${line.id}`, slips.current === 0);
      logActivity('opening-line');
    }
  }, [ply, steps.length, finished, mode, line]);

  if (!line) {
    return (
      <Empty title="No such opening" text="That line isn’t in the library.">
        <Button title="See all openings" onPress={() => router.replace('/train/openings')} />
      </Empty>
    );
  }

  const step = steps[ply];
  const mine = step?.color === line.side;
  const fen = step ? step.before : steps[steps.length - 1].after;
  const last = ply > 0 ? steps[ply - 1] : undefined;
  const showArrow = mine && (mode === 'learn' || wrong);
  const hints: Arrow[] | undefined = showArrow ? [{ from: step.from, to: step.to, tone: 'green' } as Arrow] : undefined;

  function onMove(move: BoardMove) {
    if (!mine) return;
    if (move.from === step.from && move.to === step.to) {
      setWrong(false);
      setPly(ply + 1);
    } else {
      if (!wrong) slips.current++;
      setWrong(true);
    }
  }

  const moveNumber = step ? `${Math.floor(ply / 2) + 1}${step.color === 'w' ? '.' : '…'}` : '';
  const message = finished
    ? mode === 'learn'
      ? 'That is the whole line. Now try it from memory.'
      : slips.current === 0
        ? 'Perfect. It will come back for review in a few days.'
        : `Done, with ${slips.current} slip${slips.current === 1 ? '' : 's'}. It will come back later today.`
    : !mine
      ? 'They’re replying…'
      : wrong
        ? `The line continues ${moveNumber} ${step.san}. Play it to carry on.`
        : mode === 'learn'
          ? `Play ${moveNumber} ${step.san}.`
          : 'Your move. What does the line play here?';

  const good = finished && (mode === 'learn' || slips.current === 0);

  return (
    <BoardScreen>
      <Stack.Screen options={{ title: line.name }} />
      <Column>
        <Txt color={theme.textDim}>{line.idea}</Txt>
        <StepBar total={Math.ceil(steps.length / 2)} done={finished ? Math.ceil(steps.length / 2) : Math.floor(ply / 2)} />
      </Column>
      <Chessboard
        fen={fen}
        size={size}
        orientation={line.side}
        playerColor={line.side}
        disabled={finished || !mine}
        lastMove={last}
        onMove={onMove}
        hints={hints}
      />
      <Column>
        <CoachBubble text={message} tone={wrong && !finished ? 'incorrect' : good ? 'correct' : 'neutral'} testID="opening-status" />
        {finished ? (
          <>
            {mode === 'test' && next && <NextButton next={next} primary />}
            <Button
              title={mode === 'learn' ? 'Test me' : 'Again from memory'}
              variant={mode === 'test' && next ? 'secondary' : 'primary'}
              onPress={() => restart('test')}
            />
            {mode === 'learn' && next && <NextButton next={next} />}
            <Button title="Back to openings" variant="quiet" onPress={() => router.back()} />
          </>
        ) : (
          <>
            <Button
              title={mode === 'learn' ? 'Skip to the test' : 'Show me the line first'}
              variant="secondary"
              onPress={() => restart(mode === 'learn' ? 'test' : 'learn')}
            />
            {next && <NextButton next={next} />}
          </>
        )}
      </Column>
    </BoardScreen>
  );
}

/** Swap this drill for the next line in the list, so Back still returns to the list. */
function NextButton({ next, primary }: { next: OpeningLine; primary?: boolean }) {
  return (
    <Button
      title={primary ? 'Next opening' : 'Skip to the next opening'}
      variant={primary ? 'primary' : 'quiet'}
      onPress={() => router.replace(`/train/opening/${next.id}`)}
    />
  );
}
