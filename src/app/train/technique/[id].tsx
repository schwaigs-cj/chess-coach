import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button } from '../../../components/Button';
import { Chessboard } from '../../../components/Chessboard';
import { CoachBubble } from '../../../components/CoachBubble';
import { BoardScreen, Column, Empty, Section } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { fromFen, randomStart, type BoxPosition } from '../../../lib/techniques/boxMate';
import { Demo, startFrame, type Frame } from '../../../lib/techniques/demo';
import { techniqueById, type Technique } from '../../../lib/techniques/techniques';
import { radius, size as sizes, space, theme } from '../../../lib/theme';

const AUTO_MS = 1500;
/** A safety stop: every tested position mates well inside this. */
const MAX_FRAMES = 140;

const INTRO = 'The tinted squares are the box: everywhere the king can still go. Tap Next to watch it shrink.';

/**
 * "Show me": the coach plays a basic mate from any position, one move at a
 * time, saying which step of the method each move is.
 */
export default function TechniqueScreen() {
  const params = useLocalSearchParams<{ id: string; fen?: string }>();
  const technique = techniqueById(params.id);
  if (!technique) {
    return (
      <Empty title="No such lesson" text="It may have been renamed or removed.">
        <Button title="See all endgames" onPress={() => router.replace('/train/endgames')} />
      </Empty>
    );
  }
  return <Walkthrough technique={technique} fromDrill={params.fen} />;
}

function Walkthrough({ technique, fromDrill }: { technique: Technique; fromDrill?: string }) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 2 * space.md, height - 360, sizes.column)) / 8) * 8;

  const [demo, setDemo] = useState(() => {
    const drill = fromDrill ? fromFen(fromDrill) : null;
    const pos = drill ?? fromFen(technique.startFen)!;
    return { run: new Demo(technique, pos), first: startFrame(pos, drill ? 'Here is your position from the drill. ' + INTRO : INTRO) };
  });
  const [frames, setFrames] = useState<Frame[]>([demo.first]);
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);

  function begin(pos: BoxPosition, intro: string) {
    const first = startFrame(pos, intro);
    setDemo({ run: new Demo(technique, pos), first });
    setFrames([first]);
    setIndex(0);
    setAutoplay(false);
  }

  const frame = frames[index];
  const last = frames[frames.length - 1];
  const finished = last?.end !== undefined;
  const atEnd = index === frames.length - 1;

  function forward() {
    if (!atEnd) return setIndex(index + 1);
    if (finished) return;
    const added = frames.length < MAX_FRAMES ? demo.run.next() : null;
    if (!added) {
      setFrames([...frames.slice(0, -1), { ...last, end: last.end ?? 'stuck' }]);
      return;
    }
    setFrames([...frames, added]);
    setIndex(index + 1);
  }

  // Auto-play steps forward until mate.
  const playing = autoplay && !(atEnd && finished);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(forward, frame?.who === 'coach' ? AUTO_MS : AUTO_MS * 0.6);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, index, frames.length]);

  if (!frame) return <View />;

  // The recipe step to light up: the latest coach move at or before this frame.
  let step: number | undefined;
  for (let i = index; i >= 0 && step === undefined; i--) step = frames[i].step;
  const boxSize = frame.end === 'mate' ? 0 : frame.box.length;

  const mated = frame.end === 'mate';

  return (
    <BoardScreen>
      <Stack.Screen options={{ title: technique.title }} />
      <Chessboard
        fen={frame.fen}
        size={size}
        orientation={fromFen(frame.fen)?.attacker ?? 'w'}
        lastMove={frame.lastMove}
        zone={mated ? [] : frame.box}
      />

      <Column>
        <View style={styles.meta}>
          <Txt variant="label" color={theme.accent} style={styles.fill}>
            {mated ? 'Checkmate' : `The box is ${boxSize} square${boxSize === 1 ? '' : 's'}`}
          </Txt>
          <Txt variant="small" color={theme.textDim}>
            {index > 0 ? `Move ${Math.ceil(index / 2)}` : 'Start'}
          </Txt>
        </View>
        <CoachBubble text={frame.text} tone={mated ? 'correct' : 'neutral'} compact testID="show-me-text" />
        {frame.end === 'stuck' && (
          <Txt color={theme.textDim}>The coach couldn’t find a way on from here. Try a new position.</Txt>
        )}
        {!(atEnd && finished) ? (
          <View style={styles.controls}>
            <View style={styles.fill}>
              <Button
                title="Back"
                variant="secondary"
                disabled={index === 0}
                onPress={() => {
                  setAutoplay(false);
                  setIndex(index - 1);
                }}
              />
            </View>
            <View style={styles.fill}>
              <Button title={playing ? 'Pause' : 'Play'} variant="secondary" onPress={() => setAutoplay(!playing)} />
            </View>
            <View style={styles.fill}>
              <Button
                title="Next"
                onPress={() => {
                  setAutoplay(false);
                  forward();
                }}
              />
            </View>
          </View>
        ) : (
          mated && <Txt color={theme.textDim}>That’s the whole method, and it works from any position. Now try it yourself.</Txt>
        )}
        <Button
          title={fromDrill ? 'Back to the drill' : 'Try it yourself'}
          variant={mated ? 'primary' : 'secondary'}
          onPress={() => (fromDrill ? router.back() : router.push(`/train/endgame/${technique.endgameId}`))}
        />
        <Button
          title="Show me another position"
          variant="quiet"
          onPress={() => begin(randomStart(technique.pieces), 'A new position. ' + INTRO)}
        />
      </Column>

      <Column>
        <Section title="The idea" note={technique.idea} />
        <Section title="Every move, ask in this order" note="The first one that fits is your move." />
        <View>
          {technique.recipe.map((r, i) => (
            <View key={r.name} style={[styles.recipe, step === i && styles.recipeOn]} testID={step === i ? 'recipe-current' : undefined}>
              <Txt variant="heading" color={step === i ? theme.accent : theme.text}>
                {i + 1}. {r.name}
              </Txt>
              <Txt color={theme.textDim}>{r.text}</Txt>
            </View>
          ))}
        </View>
        <Section title="Words to know" />
        {technique.terms.map((t) => (
          <View key={t.term}>
            <Txt variant="label">{t.term}</Txt>
            <Txt color={theme.textDim}>{t.meaning}</Txt>
          </View>
        ))}
      </Column>
    </BoardScreen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  controls: { flexDirection: 'row', gap: space.sm },
  // The current step fills past the column, so its words stay in line with the rest.
  recipe: { padding: space.md, marginHorizontal: -space.md, borderRadius: radius.md },
  recipeOn: { backgroundColor: theme.panel },
});
