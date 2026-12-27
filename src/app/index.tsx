import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Redirect, router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button, IconButton } from '../components/Button';
import { Card } from '../components/Card';
import { Meter } from '../components/LessonBits';
import { Logo } from '../components/Logo';
import { MiniBoard } from '../components/MiniBoard';
import { PositionRow } from '../components/PositionRow';
import { RankClimb } from '../components/RankClimb';
import { Rocket } from '../components/Rocket';
import { SceneTile } from '../components/SceneTile';
import { Section } from '../components/Screen';
import { Sky } from '../components/Sky';
import { Txt } from '../components/Txt';
import { analysisAvailable } from '../lib/analysis/queue';
import type { Category } from '../lib/coach/advice';
import { usePlan } from '../lib/coach/usePlan';
import { ENDGAMES } from '../lib/endgames';
import { OPENINGS } from '../lib/openings/library';
import { isRated, MIN_GAMES } from '../lib/placement';
import { endgameScene, gameScene, leakScene, openingScene, START, taskScene, type Scene } from '../lib/scenes/scenes';
import { tourSeen } from '../lib/tour';
import { SHORT_SCREEN, size, space, theme } from '../lib/theme';

/** The sky behind the rocket, below the status bar. */
const HERO = 424;
/** How far the main card rides up over the chessboard floor. */
const OVERLAP = 104;
const ROCKET = 158;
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

/** A mate in one with the back rank blocked: what a puzzle looks like. */
const PUZZLE: Scene = { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', orientation: 'w', focus: ['g8', 'h7'] };
/** A knight left where a pawn can take it: what a lesson is about, until there are mistakes to show. */
const HANGING: Scene = { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2BNP3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', orientation: 'w', focus: ['d4', 'e5'] };

/** The other side of the board. */
const BOT: Scene = { ...START, focus: ['d8'] };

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
  const inner = Math.min(width - space.lg * 2, size.column);

  // The newest loss is the game with the most to teach. Skipped when it's already today's mission.
  const lastLoss = games.filter((g) => g.result === 'loss').sort((a, b) => b.playedAt - a.playedAt)[0];
  const review = lastLoss && !(main === 'next' && next.href === `/game/${lastLoss.id}`) ? lastLoss : undefined;
  const reviewed = review && analyses.get(review.id);
  const slips = reviewed ? reviewed.counts[review.userColor].blunder + reviewed.counts[review.userColor].mistake : 0;

  // Each way to practise is shown by what you'd meet there next.
  const at = (category: Category) => plan.tasks.find((t) => t.category === category);
  const sceneOf = (category: Category, otherwise: Scene) => {
    const task = at(category);
    return (task && taskScene(task, { games, analyses, profile })) ?? otherwise;
  };
  // The mission shows the costliest habit, so this shows the next one.
  const lesson = leakScene(profile?.leaks[main === 'next' && next.category === 'tactics' ? 1 : 0], games, analyses);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + space.lg }}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > space.sm)}
        scrollEventThrottle={16}
      >
        <View style={{ height: HERO + insets.top }}>
          <Sky width={width} height={HERO + insets.top} horizon={0.7} glowX={0.78} glowY={0.4} clear={0.55} />
          <View style={[styles.hero, { paddingTop: insets.top + space.sm }]}>
            <View style={styles.top}>
              <Logo />
              <IconButton icon="menu" label="Menu" onPress={go('/menu')} testID="home-menu" />
            </View>
            <View style={styles.stage}>
              <View style={styles.fill}>
                {level && goal ? (
                  <>
                    <Txt variant="hero" numberOfLines={1} adjustsFontSizeToFit testID="home-rating">
                      {level.rating}
                    </Txt>
                    <Txt variant="small" color={theme.textDim} style={styles.source}>
                      {level.source}
                      {streak > 1 ? `, ${streak} days in a row` : ''}
                    </Txt>
                    <RankClimb
                      value={1 - (goal - level.rating) / MILESTONE}
                      width={Math.min(inner * 0.6, 240)}
                      label={`${goal - level.rating} points to ${goal}`}
                    />
                    <Txt variant="label" style={styles.goal}>
                      {goal - level.rating} points to {goal}
                    </Txt>
                  </>
                ) : (
                  <Txt variant="headline" style={styles.hello}>
                    Let’s raise your rating
                  </Txt>
                )}
              </View>
              <View style={styles.rocket}>
                <Rocket size={ROCKET} />
              </View>
            </View>
          </View>
        </View>

        <View style={styles.column}>
          {main === 'link' && (
            <Card>
              <Txt variant="title">Link your account</Txt>
              <Txt>I’ll take your level from your rating and learn from your real games.</Txt>
              <Button title="Link Chess.com or Lichess" onPress={go('/accounts')} />
              <Button
                title={placing ? `Continue placement (game ${placement.games.length + 1} of ${MIN_GAMES})` : `New here? Play ${MIN_GAMES} quick games`}
                variant="quiet"
                onPress={go('/placement')}
              />
            </Card>
          )}
          {main === 'analyse' && (
            <Card testID="home-analyse">
              <Txt variant="title">Let me study your games</Txt>
              <Txt>I’ll find the mistakes that cost you most, then build your training around them.</Txt>
              <AnalyseButtons games={games} unanalysed={unanalysed} started={analyses.size > 0} />
            </Card>
          )}
          {main === 'next' && (
            <Card style={styles.mission} testID="home-next">
              {scene && <MiniBoard scene={scene} width={inner} cols={8} rows={height < SHORT_SCREEN ? 3 : 4} bleed />}
              <View style={styles.words}>
                {scene?.caption && (
                  <Txt variant="small" color={theme.textDim}>
                    {scene.caption}
                  </Txt>
                )}
                <Txt variant="title">{next.title}</Txt>
                <Txt color={theme.textDim}>{next.detail}</Txt>
                <View style={styles.start}>
                  <Button title={START_LABEL[next.category]} onPress={go(next.href as Href)} />
                </View>
              </View>
            </Card>
          )}

          {analysing && (
            <Card>
              <Txt testID="home-analysis">
                Studying your games: {queue.finished} of {queue.finished + queue.remaining} done
              </Txt>
              <Meter value={queue.finished / (queue.finished + queue.remaining)} />
            </Card>
          )}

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

          <Section title="Practise" />
          <View style={styles.tiles}>
            <SceneTile scene={lesson ?? HANGING} tone={theme.room.lessons} title="Lessons" detail="From your mistakes" onPress={go('/train/lessons')} />
            <SceneTile scene={PUZZLE} tone={theme.room.puzzles} title="Puzzles" detail="Fresh, at your level" onPress={go('/train/puzzles')} />
            <SceneTile scene={sceneOf('openings', openingScene(OPENINGS[0]))} tone={theme.room.openings} title="Openings" detail="Start games strong" onPress={go('/train/openings')} />
            <SceneTile scene={sceneOf('endgames', endgameScene(ENDGAMES[0]))} tone={theme.room.endgames} title="Endgames" detail="Finish what you win" onPress={go('/train/endgames')} />
          </View>

          <SceneTile scene={BOT} tone={theme.room.play} wide title="Play the bot" detail="Any level or speed" onPress={go('/play')} />
        </View>
      </ScrollView>
      {/* Keeps scrolled content out from behind the clock and camera. */}
      {scrolled && <View style={[styles.statusBar, { height: insets.top }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: theme.sky.top },
  hero: { width: '100%', maxWidth: size.column + space.lg * 2, alignSelf: 'center', paddingHorizontal: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stage: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.lg },
  fill: { flex: 1 },
  hello: { paddingTop: space.xxl },
  source: { marginBottom: space.md },
  goal: { marginTop: space.xs },
  rocket: { width: '32%', alignItems: 'center' },
  column: { width: '100%', maxWidth: size.column + space.lg * 2, alignSelf: 'center', paddingHorizontal: space.lg, gap: space.md, marginTop: -OVERLAP },
  mission: { padding: 0, gap: 0, overflow: 'hidden' },
  words: { padding: space.lg, gap: space.xs },
  start: { marginTop: space.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.lg, marginBottom: space.xs },
});
