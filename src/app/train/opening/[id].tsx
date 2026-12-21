import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Chess } from 'chess.js';
import type { Arrow } from '../../../components/BoardArrows';
import { Button } from '../../../components/Button';
import { Chessboard, type BoardMove } from '../../../components/Chessboard';
import { useCoachData } from '../../../lib/coach/useCoachData';
import { nextOpening, OPENINGS, openingOrder, type OpeningLine } from '../../../lib/openings/library';
import { logActivity } from '../../../lib/train/log';
import { recordReview } from '../../../lib/train/srs';
import { theme } from '../../../lib/theme';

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
  const size = Math.floor(Math.max(240, Math.min(width - 24, height - 360, 560)) / 8) * 8;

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
      <View style={styles.screen}>
        <Text style={styles.body}>That opening isn’t in the library.</Text>
      </View>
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
      ? '…'
      : wrong
        ? `The line continues ${moveNumber} ${step.san}. Play it to carry on.`
        : mode === 'learn'
          ? `Play ${moveNumber} ${step.san}.`
          : 'Your move. What does the line play here?';

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: line.name }} />
      <View style={{ width: size, gap: 4 }}>
        <Text style={styles.idea}>{line.idea}</Text>
      </View>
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
      <View style={[styles.panel, { width: size }]}>
        <Text style={styles.dim}>
          {mode === 'learn' ? 'Learning' : 'From memory'} · move {Math.min(Math.floor(ply / 2) + 1, Math.ceil(steps.length / 2))} of{' '}
          {Math.ceil(steps.length / 2)}
        </Text>
        <Text style={[styles.message, wrong && !finished && styles.bad]} testID="opening-status">
          {message}
        </Text>
        {finished ? (
          <>
            <Button title={mode === 'learn' ? 'Test me' : 'Again from memory'} onPress={() => restart('test')} />
            {next && <NextButton next={next} primary={mode === 'test'} />}
            <Button title="Back to openings" variant="secondary" onPress={() => router.back()} />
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
      </View>
    </ScrollView>
  );
}

/** Swap this drill for the next line in the list, so Back still returns to the list. */
function NextButton({ next, primary }: { next: OpeningLine; primary?: boolean }) {
  return (
    <Button
      title={`Next: ${next.name}`}
      variant={primary ? 'primary' : 'secondary'}
      onPress={() => router.replace(`/train/opening/${next.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  panel: { gap: 10 },
  idea: { color: theme.textDim, fontSize: 14, lineHeight: 20 },
  body: { color: theme.text, fontSize: 15 },
  dim: { color: theme.textDim, fontSize: 13 },
  message: { color: theme.text, fontSize: 17, fontWeight: '700', lineHeight: 23 },
  bad: { color: theme.danger },
});
