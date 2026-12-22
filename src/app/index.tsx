import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Redirect, router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button, IconButton } from '../components/Button';
import { Card } from '../components/Card';
import { FeatureTile } from '../components/FeatureTile';
import { Meter } from '../components/LessonBits';
import { Logo } from '../components/Logo';
import { Rocket } from '../components/Rocket';
import { Sky } from '../components/Sky';
import { Txt } from '../components/Txt';
import { analysisAvailable } from '../lib/analysis/queue';
import { CATEGORY_LABEL } from '../lib/coach/advice';
import { usePlan } from '../lib/coach/usePlan';
import { isRated, MIN_GAMES } from '../lib/placement';
import { tourSeen } from '../lib/tour';
import { size, space, theme } from '../lib/theme';

/** The sky behind the rocket, below the status bar. */
const HERO = 460;
/** How far the main card rides up over the chessboard floor. */
const OVERLAP = 130;
const ROCKET = 170;
/** Ratings climb in steps of this size. */
const MILESTONE = 100;

export default function Home() {
  const { width } = useWindowDimensions();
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
  const lastLoss = games.filter((g) => g.result === 'loss').sort((a, b) => b.playedAt - a.playedAt)[0];
  const goal = level && (Math.floor(level.rating / MILESTONE) + 1) * MILESTONE;
  const go = (href: Href) => () => router.push(href);

  // One card carries the screen's one main action: get a level, study the games, or do today's task.
  const main = !level ? 'link' : !profile && unanalysed > 0 && !analysing && analysisAvailable ? 'analyse' : next ? 'next' : null;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > space.sm)}
        scrollEventThrottle={16}
      >
        <View style={{ height: HERO + insets.top }}>
          <Sky width={width} height={HERO + insets.top} horizon={0.66} glowX={0.74} glowY={0.42} clear={0.5} />
          <View style={[styles.hero, { paddingTop: insets.top + space.sm }]}>
            <View style={styles.top}>
              <Logo />
              <IconButton icon="menu" label="Menu" onPress={go('/menu')} testID="home-menu" />
            </View>
            <View style={styles.stage}>
              <View style={styles.fill}>
                {level && goal ? (
                  <>
                    <Txt variant="label" color={theme.accent}>
                      {level.source}
                    </Txt>
                    <Txt variant="hero" numberOfLines={1} adjustsFontSizeToFit testID="home-rating">
                      {level.rating}
                    </Txt>
                    <Txt variant="heading">
                      {goal - level.rating} to go to {goal}
                    </Txt>
                    {streak > 1 && (
                      <Txt variant="small" color={theme.textDim}>
                        {streak} days in a row
                      </Txt>
                    )}
                  </>
                ) : (
                  <Txt variant="headline">Let’s raise your rating</Txt>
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
            <Card style={styles.mission}>
              <Txt variant="label" color={theme.accent}>
                Start here
              </Txt>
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
            <Card style={styles.mission} testID="home-analyse">
              <Txt variant="label" color={theme.accent}>
                Start here
              </Txt>
              <Txt variant="title">Let me study your games</Txt>
              <Txt>I’ll find the mistakes that cost you most, then build your training around them.</Txt>
              <AnalyseButtons games={games} unanalysed={unanalysed} started={analyses.size > 0} />
            </Card>
          )}
          {main === 'next' && next && (
            <Card style={styles.mission} testID="home-next">
              <Txt variant="label" color={theme.accent}>
                Today’s mission · {CATEGORY_LABEL[next.category]}
              </Txt>
              <Txt variant="title">{next.title}</Txt>
              <Txt>{next.detail}</Txt>
              <Button title="Start" onPress={go(next.href as Href)} />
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

          <View style={styles.tiles}>
            <FeatureTile
              icon="replay"
              title="Review a game"
              detail={lastLoss ? 'Fix your last loss' : games.length > 0 ? 'Pick one of yours' : 'Bring in your games'}
              color={theme.feature.review}
              onPress={go(lastLoss ? `/game/${lastLoss.id}` : games.length > 0 ? '/games' : '/accounts')}
              testID="home-review"
            />
            <FeatureTile icon="lesson" title="Lessons" detail="From your mistakes" color={theme.feature.lessons} onPress={go('/train/lessons')} />
            <FeatureTile icon="puzzle" title="Puzzles" detail="Fresh, at your level" color={theme.feature.puzzles} onPress={go('/train/puzzles')} />
            <FeatureTile icon="opening" title="Openings" detail="Start games strong" color={theme.feature.openings} onPress={go('/train/openings')} />
            <FeatureTile icon="endgame" title="Endgames" detail="Finish what you win" color={theme.feature.endgames} onPress={go('/train/endgames')} />
            <FeatureTile icon="play" title="Play the bot" detail="Any level or speed" color={theme.feature.play} onPress={go('/play')} />
          </View>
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
  fill: { flex: 1, paddingTop: space.xl },
  rocket: { width: '38%', alignItems: 'center' },
  column: { width: '100%', maxWidth: size.column + space.lg * 2, alignSelf: 'center', padding: space.lg, gap: space.lg, marginTop: -OVERLAP },
  mission: { backgroundColor: theme.sky.card, borderWidth: 1, borderColor: theme.sky.cardEdge },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
