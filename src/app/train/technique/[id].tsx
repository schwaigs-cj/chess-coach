import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button } from '../../../components/Button';
import { Chessboard } from '../../../components/Chessboard';
import { fromFen, randomStart, type BoxPosition } from '../../../lib/techniques/boxMate';
import { Demo, startFrame, type Frame } from '../../../lib/techniques/demo';
import { techniqueById, type Technique } from '../../../lib/techniques/techniques';
import { radius, space, theme, type } from '../../../lib/theme';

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
      <View style={styles.screen}>
        <Text style={styles.body}>That lesson doesn’t exist.</Text>
      </View>
    );
  }
  return <Walkthrough technique={technique} fromDrill={params.fen} />;
}

function Walkthrough({ technique, fromDrill }: { technique: Technique; fromDrill?: string }) {
  const { width, height } = useWindowDimensions();
  const size = Math.floor(Math.max(240, Math.min(width - 24, height - 300, 560)) / 8) * 8;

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

  if (!frame) return <View style={styles.screen} />;

  // The recipe step to light up: the latest coach move at or before this frame.
  let step: number | undefined;
  for (let i = index; i >= 0 && step === undefined; i--) step = frames[i].step;
  const boxSize = frame.end === 'mate' ? 0 : frame.box.length;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Show me' }} />
      <View style={styles.column}>
        <Text style={styles.title}>{technique.title}</Text>
      </View>

      <Chessboard
        fen={frame.fen}
        size={size}
        orientation={fromFen(frame.fen)?.attacker ?? 'w'}
        lastMove={frame.lastMove}
        zone={frame.end === 'mate' ? [] : frame.box}
      />

      <View style={[styles.column, { maxWidth: size }]}>
        <View style={styles.meta}>
          <Text style={styles.label}>{frame.end === 'mate' ? 'Checkmate' : `Box: ${boxSize} square${boxSize === 1 ? '' : 's'}`}</Text>
          <Text style={styles.dim}>{frames.length > 1 ? `Move ${Math.ceil(index / 2)}` : 'Start'}</Text>
        </View>
        <View style={[styles.note, frame.who === 'king' && styles.noteKing]}>
          <Text style={[styles.noteText, frame.who === 'king' && styles.dimText]} testID="show-me-text">
            {frame.text}
          </Text>
          {frame.end === 'stuck' && (
            <Text style={styles.dimText}>The coach couldn’t find a way on from here. Try a new position.</Text>
          )}
        </View>
        <View style={styles.controls}>
          <View style={styles.control}>
            <Button title="Back" variant="secondary" disabled={index === 0} onPress={() => { setAutoplay(false); setIndex(index - 1); }} />
          </View>
          <View style={styles.control}>
            <Button
              title={playing ? 'Pause' : 'Play'}
              variant="secondary"
              disabled={atEnd && finished}
              onPress={() => setAutoplay(!playing)}
            />
          </View>
          <View style={styles.control}>
            <Button title="Next" disabled={atEnd && finished} onPress={() => { setAutoplay(false); forward(); }} />
          </View>
        </View>
        {atEnd && frame.end === 'mate' && (
          <Text style={styles.body}>
            That’s the whole method. It works from any position: try a new one, or play it yourself against the engine.
          </Text>
        )}
        <Button
          title="Show me from a new position"
          variant="secondary"
          onPress={() => begin(randomStart(technique.pieces), 'A new position. ' + INTRO)}
        />
        <Button
          title={fromDrill ? 'Back to the drill' : 'Try it yourself'}
          variant={frame.end === 'mate' ? 'primary' : 'secondary'}
          onPress={() => (fromDrill ? router.back() : router.push(`/train/endgame/${technique.endgameId}`))}
        />
      </View>

      <View style={styles.column}>
        <View style={styles.card}>
          <Text style={styles.label}>The idea</Text>
          <Text style={styles.body}>{technique.idea}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.label}>The method, every move</Text>
          {technique.recipe.map((r, i) => (
            <View key={r.name} style={[styles.recipe, step === i && styles.recipeOn]} testID={step === i ? 'recipe-current' : undefined}>
              <Text style={[styles.recipeName, step === i && { color: theme.accent }]}>
                {i + 1}. {r.name}
              </Text>
              <Text style={styles.dimText}>{r.text}</Text>
            </View>
          ))}
          <Text style={styles.dimText}>Check them in order. The first one that fits is your move.</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.label}>Words to know</Text>
          {technique.terms.map((t) => (
            <Text key={t.term} style={styles.dimText}>
              <Text style={styles.term}>{t.term}: </Text>
              {t.meaning}
            </Text>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: space.md, gap: space.md, paddingBottom: space.xxl },
  column: { width: '100%', maxWidth: 560, gap: space.sm },
  title: { color: theme.text, ...type.title },
  body: { color: theme.text, ...type.body },
  dim: { color: theme.textDim, ...type.small },
  dimText: { color: theme.textDim, ...type.small },
  label: { color: theme.accent, ...type.label },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  note: { borderLeftWidth: 3, borderLeftColor: theme.accent, paddingLeft: space.md, minHeight: 44, justifyContent: 'center' },
  noteKing: { borderLeftColor: theme.border },
  noteText: { color: theme.text, ...type.body },
  controls: { flexDirection: 'row', gap: space.sm },
  control: { flex: 1 },
  card: { backgroundColor: theme.panel, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  recipe: { borderLeftWidth: 3, borderLeftColor: 'transparent', paddingLeft: space.sm, gap: 2 },
  recipeOn: { borderLeftColor: theme.accent },
  recipeName: { color: theme.text, ...type.heading, fontSize: 15 },
  term: { color: theme.text, fontWeight: '700' },
});
