import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, Stack, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { Chessboard, type BoardMove } from '../components/Chessboard';
import { Burst } from '../components/LessonBits';
import { Rocket } from '../components/Rocket';
import { Sky } from '../components/Sky';
import { FIRST_WIN, TOUR, type TourStep } from '../components/tourSteps';
import { Txt } from '../components/Txt';
import { framesOf, markTourSeen } from '../lib/tour';
import { useReduceMotion } from '../lib/useReduceMotion';
import { radius, size, SHORT_SCREEN, space, theme, type } from '../lib/theme';

/** Time each move of a demo stays on the board. */
const MOVE_MS = 1300;
/** Room kept for the progress bar, the words and the buttons. */
const RESERVED = 420;

/** The first-login tour: a checkmate to play, then each feature on its own board. */
export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const [won, setWon] = useState(false);
  const [misses, setMisses] = useState(0);
  const step = TOUR[at];
  const last = at === TOUR.length - 1;
  const first = at === 0;
  const titleStyle = height < SHORT_SCREEN ? 'title' : 'headline';
  const boardSize = Math.floor(Math.max(200, Math.min(width - space.xxl * 2, height - insets.top - insets.bottom - RESERVED, size.column)) / 8) * 8;

  // Home goes underneath, so Back from the next screen lands there and not in the tour.
  const leave = async (to?: Href) => {
    await markTourSeen();
    router.dismissTo('/');
    if (to) router.push(to);
  };
  const next = () => setAt(at + 1);
  const onMove = (m: BoardMove) => (m.from === FIRST_WIN.from && m.to === FIRST_WIN.to ? setWon(true) : setMisses((n) => n + 1));

  const words =
    first && won
      ? { label: 'You won', title: 'Checkmate!', text: 'The king has nowhere to go. Now let me show you around.' }
      : first && misses > 0
        ? { ...step, text: 'Not that one. Move the rook all the way up, to the far side of the board.' }
        : step;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <Sky width={width} height={height} horizon={0.6} glowY={0.36} floor={0.45} glow={step.color} />
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.bars} accessibilityLabel={`Step ${at + 1} of ${TOUR.length}`} testID="tour-progress">
          {TOUR.map((s, i) => (
            <View key={s.key} style={[styles.bar, i <= at && { backgroundColor: step.color }]} />
          ))}
        </View>
        <Button title="Skip" variant="quiet" onPress={() => leave()} testID="tour-skip" />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.art}>
          {last ? (
            <Rocket size={boardSize * 0.62} />
          ) : first ? (
            <Glow color={step.color}>
              {/* A fresh board after a miss, so the rook isn't left picked up. */}
              <Chessboard
                key={misses}
                {...(won ? framesOf(FIRST_WIN.fen, ['Rd8#'])[1] : { fen: FIRST_WIN.fen })}
                size={boardSize}
                playerColor="w"
                disabled={won}
                highlights={won ? undefined : [FIRST_WIN.from]}
                onMove={onMove}
              />
            </Glow>
          ) : (
            <Demo key={step.key} step={step} size={boardSize} />
          )}
          {first && won && <Burst />}
        </View>
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Txt variant="label" color={step.color} center>
            {words.label}
          </Txt>
          {/* On the first step, room for two lines keeps the board still when the title changes. */}
          <View style={first && [styles.firstTitle, { minHeight: type[titleStyle].lineHeight * 2 }]}>
            <Txt variant={titleStyle} center testID="tour-title">
              {words.title}
            </Txt>
          </View>
          <Txt center testID="tour-text">
            {words.text}
          </Txt>
        </View>
      </ScrollView>

      <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        {last ? (
          <>
            <Button title="Link Chess.com or Lichess" onPress={() => leave('/accounts')} testID="tour-link" />
            <Button title="I’m new to online chess" variant="quiet" onPress={() => leave('/placement')} testID="tour-new" />
          </>
        ) : first && !won ? (
          <Button title="Show me" variant="secondary" onPress={() => setWon(true)} testID="tour-show" />
        ) : (
          <Button title={first ? 'Show me around' : 'Next'} onPress={next} testID="tour-next" />
        )}
      </View>
    </View>
  );
}

function Glow({ color, children }: { color: string; children: React.ReactNode }) {
  return <View style={[styles.glow, { backgroundColor: color, boxShadow: `0 0 ${space.xxl}px ${color}` }]}>{children}</View>;
}

/** A board that plays the step's moves over and over. With Reduce Motion on, it shows the last one. */
function Demo({ step, size: boardSize }: { step: TourStep; size: number }) {
  const frames = step.frames!;
  const reduce = useReduceMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (reduce !== false) return;
    // The last position stays up for an extra beat before it starts again.
    const timer = setInterval(() => setAt((i) => (i + 1) % (frames.length + 1)), MOVE_MS);
    return () => clearInterval(timer);
  }, [reduce, frames.length]);
  const frame = frames[reduce ? frames.length - 1 : Math.min(at, frames.length - 1)];
  return (
    <Glow color={step.color}>
      <Chessboard {...frame} size={boardSize} />
    </Glow>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.ink },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg },
  bars: { flex: 1, flexDirection: 'row', gap: space.xs },
  bar: { flex: 1, height: size.edge, borderRadius: radius.pill, backgroundColor: theme.sky.track },
  body: { flexGrow: 1, justifyContent: 'space-between', gap: space.lg, paddingVertical: space.lg },
  art: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { padding: space.xs, borderRadius: radius.md },
  firstTitle: { justifyContent: 'flex-end' },
  words: { gap: space.sm, paddingHorizontal: space.xl, width: '100%', maxWidth: size.column, alignSelf: 'center' },
  foot: { paddingHorizontal: space.lg, gap: space.xs, width: '100%', maxWidth: size.column, alignSelf: 'center' },
});
