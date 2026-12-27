import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Redirect, router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button, IconButton } from '../components/Button';
import { Card } from '../components/Card';
import { Meter } from '../components/LessonBits';
import { Logo } from '../components/Logo';
import { PieceTile } from '../components/PieceTile';
import { PositionRow } from '../components/PositionRow';
import { Poster } from '../components/Poster';
import { RatingBar } from '../components/RatingBar';
import { Section } from '../components/Screen';
import { Txt } from '../components/Txt';
import { analysisAvailable } from '../lib/analysis/queue';
import type { Category } from '../lib/coach/advice';
import { usePlan } from '../lib/coach/usePlan';
import { isRated, MIN_GAMES } from '../lib/placement';
import { gameScene, taskScene, walkedInto, type Scene } from '../lib/scenes/scenes';
import { tourSeen } from '../lib/tour';
import { SHORT_SCREEN, size, space, theme } from '../lib/theme';

/** The pawn fills what the rating and the task leave free, so the button is on the first screen. */
const PAWN = { min: 104, max: 241 };
/** Room for the top bar, the rating and the task. */
const RESERVED = 596;
/** Ratings climb in steps of this size. */
const MILESTONE = 100;

/** The start button says what starts. */
const START_LABEL: Record<Category, string> = {
  tactics: 'Start the lesson',
  play: 'Play now',
  strategy: 'Review it',
  endgames: 'Start the drill',
  openings: 'Learn the line',
};

/** A knight left where a pawn can take it: what a lesson is about, until there are mistakes to show. */
const HANGING: Scene = { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2BNP3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', orientation: 'w', focus: ['d4', 'e5'] };

export default function Home() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [scrolled, setScrolled] = useState(false);
  const { loading, games, analyses, accounts, placement, profile, level, queue, plan, streak } = usePlan();
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    tourSeen().then(setSeen);
  }, []);
  if (loading || seen === null) return <View style={styles.screen} />;

  // Only someone new gets the tour by itself; anyone can take it again from the menu.
  if (!seen && accounts.length === 0 && games.length === 0 && placement === null) return <Redirect href="/welcome" />;

  const placing = placement !== null && !isRated(placement);
  const unanalysed = games.length - analyses.size;
  const analysing = queue.remaining > 0;
  const next = plan.today[0];
  const goal = level && (Math.floor(level.rating / MILESTONE) + 1) * MILESTONE;
  const go = (href: Href) => () => router.push(href);

  // One card carries the screen's one main action: get a level, study the games, or do today's task.
  const main = !level ? 'link' : !profile && unanalysed > 0 && !analysing && analysisAvailable ? 'analyse' : next ? 'next' : null;
  const scene = main === 'next' ? taskScene(next, { games, analyses, profile }) : null;
  // The player's own mistake, in words, when it's that simple. Otherwise the task's title.
  const walked = scene && next.category === 'tactics' ? walkedInto(scene) : null;
  const short = height < SHORT_SCREEN;
  const pawn = Math.max(PAWN.min, Math.min(PAWN.max, height - insets.top - insets.bottom - RESERVED + (short ? 40 : 0)));

  // The newest loss is the game with the most to teach. Skipped when it's already today's mission.
  const lastLoss = games.filter((g) => g.result === 'loss').sort((a, b) => b.playedAt - a.playedAt)[0];
  const review = lastLoss && !(main === 'next' && next.href === `/game/${lastLoss.id}`) ? lastLoss : undefined;
  const reviewed = review && analyses.get(review.id);
  const slips = reviewed ? reviewed.counts[review.userColor].blunder + reviewed.counts[review.userColor].mistake : 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > space.sm)}
        scrollEventThrottle={16}
      >
        <View style={[styles.column, { paddingTop: insets.top + space.sm }]}>
          <View style={styles.top}>
            <Logo />
            <View style={styles.menu}>
              <IconButton icon="menu" label="Menu" onPress={go('/menu')} testID="home-menu" />
            </View>
          </View>
        </View>

        <Poster width={width} pawn={pawn}>
          {level && goal ? (
            <>
              <Txt variant={short ? 'posterShort' : 'poster'} color={theme.accentText} numberOfLines={1} testID="home-rating" accessibilityLabel={`Your rating is ${level.rating}`}>
                {level.rating}
              </Txt>
              <RatingBar from={goal - MILESTONE} to={goal} at={level.rating} />
              <Txt variant="small" color={theme.accentText}>
                {level.source}
                {streak > 1 ? `, ${streak} days in a row` : ''}
              </Txt>
            </>
          ) : (
            <Txt variant="display" color={theme.accentText} center style={styles.hello}>
              Let’s raise your rating
            </Txt>
          )}
        </Poster>

        <View style={styles.amber}>
          <View style={[styles.column, styles.mission]}>
            {main === 'link' && (
              <>
                <Txt color={theme.accentText} center>
                  I’ll take your level from your rating and learn from your real games.
                </Txt>
                <Button onAccent title="Link Chess.com or Lichess" onPress={go('/accounts')} />
                <Button
                  onAccent
                  title={placing ? `Continue placement (game ${placement.games.length + 1} of ${MIN_GAMES})` : `New here? Play ${MIN_GAMES} quick games`}
                  variant="quiet"
                  onPress={go('/placement')}
                />
              </>
            )}
            {main === 'analyse' && (
              <View style={styles.task} testID="home-analyse">
                <Txt variant="headline" color={theme.accentText}>
                  Let me study your games
                </Txt>
                <Txt color={theme.accentText}>I’ll find the mistakes that cost you most, then build your training around them.</Txt>
                <AnalyseButtons onAccent games={games} unanalysed={unanalysed} started={analyses.size > 0} />
              </View>
            )}
            {main === 'next' && (
              <View style={styles.task} testID="home-next">
                <Txt variant="headline" color={theme.accentText} style={styles.headline}>
                  {walked ?? next.title}
                </Txt>
                <Txt color={theme.accentText} numberOfLines={3}>
                  {walked && scene?.caption ? `${scene.caption}. Let’s fix the habit behind it.` : next.detail}
                </Txt>
                <Button onAccent title={START_LABEL[next.category]} onPress={go(next.href as Href)} />
              </View>
            )}
          </View>
        </View>

        <View style={[styles.column, styles.rest]}>
          {analysing && (
            <Card>
              <Txt testID="home-analysis">
                Studying your games: {queue.finished} of {queue.finished + queue.remaining} done
              </Txt>
              <Meter value={queue.finished / (queue.finished + queue.remaining)} />
            </Card>
          )}

          <Section title="Keep climbing" />
          <View style={styles.tiles}>
            <PieceTile pieces={['n']} color={theme.feature.puzzles} title="Puzzles" onPress={go('/train/puzzles')} />
            <PieceTile pieces={['p']} color={theme.feature.openings} title="Openings" onPress={go('/train/openings')} />
            <PieceTile pieces={['k']} color={theme.feature.endgames} title="Endgames" onPress={go('/train/endgames')} />
            <PieceTile pieces={['b']} color={theme.feature.lessons} title="Lessons" onPress={go('/train/lessons')} />
            <PieceTile pieces={['r', 'q', 'k']} color={theme.feature.play} wide title="Play the bot" onPress={go('/play')} />
          </View>

          <Section title={review ? 'Your last loss' : 'Your games'} />
          {review ? (
            <PositionRow
              scene={gameScene(review, reviewed)}
              title={`Against ${review.opponent}`}
              detail={review.opening}
              state={
                slips > 0
                  ? { text: `${slips} ${slips === 1 ? 'mistake' : 'mistakes'} to fix`, color: theme.blunder }
                  : { text: reviewed ? 'No big mistakes' : 'Not studied yet', color: theme.textDim }
              }
              onPress={go(`/game/${review.id}`)}
              testID="home-review"
            />
          ) : (
            <PositionRow
              scene={HANGING}
              title="Review a game"
              detail={games.length > 0 ? 'Pick one of yours' : 'Bring in your games first'}
              onPress={go(games.length > 0 ? '/games' : '/accounts')}
              testID="home-review"
            />
          )}
        </View>
      </ScrollView>
      {/* Keeps scrolled content out from behind the clock and camera. */}
      {scrolled && <View style={[styles.statusBar, { height: insets.top }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: theme.bg },
  column: { width: '100%', maxWidth: size.column + space.lg * 2, alignSelf: 'center', paddingHorizontal: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Lines the icon itself up with the edge of the page, not its tap area.
  menu: { marginRight: -space.md },
  hello: { maxWidth: '70%' },
  amber: { backgroundColor: theme.accent },
  mission: { paddingTop: space.lg, paddingBottom: space.xl, gap: space.md },
  task: { gap: space.md },
  // Breaks the line before it leaves one word on its own.
  headline: { maxWidth: '88%' },
  rest: { gap: space.md, paddingTop: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
