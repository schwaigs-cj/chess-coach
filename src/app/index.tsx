import { ScrollView, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { AnalyseButtons } from '../components/AnalyseButtons';
import { Button } from '../components/Button';
import { Card, ListGroup, ListRow } from '../components/Card';
import { Meter } from '../components/LessonBits';
import { Txt } from '../components/Txt';
import { analysisAvailable } from '../lib/analysis/queue';
import { useAuth } from '../lib/auth';
import { CATEGORY_LABEL, LEAK_INFO } from '../lib/coach/advice';
import { BAND_GOAL, fromAccount } from '../lib/coach/level';
import { usePlan } from '../lib/coach/usePlan';
import { isRated, MIN_GAMES } from '../lib/placement';
import { size, space, theme } from '../lib/theme';

export default function Home() {
  const { configured, session } = useAuth();
  const { loading, games, analyses, accounts, placement, profile, level, queue, plan, streak } = usePlan();
  if (loading) return <View style={styles.screen} />;

  const placing = placement !== null && !isRated(placement);
  const unanalysed = games.length - analyses.size;
  const analysing = queue.remaining > 0;
  const next = plan.today[0];
  const topLeak = profile?.leaks[0];
  const go = (href: Href) => () => router.push(href);

  // One card carries the screen's one main action: get a level, study the games, or do today's task.
  const main = !level ? 'link' : !profile && unanalysed > 0 && !analysing && analysisAvailable ? 'analyse' : next ? 'next' : null;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        {level && (
          <View style={styles.header}>
            <View style={styles.fill}>
              <Txt variant="small" color={theme.textDim}>
                Your rating · {level.source}
              </Txt>
              <Txt variant="display" testID="home-rating">
                {level.rating}
              </Txt>
            </View>
            {streak > 1 && (
              <Txt variant="small" color={theme.textDim}>
                {streak}-day streak
              </Txt>
            )}
          </View>
        )}

        {main === 'link' && (
          <Card>
            <Txt variant="title">Your chess coach</Txt>
            <Txt>
              Link your Chess.com or Lichess account. I’ll take your level from your rating and learn from your games.
            </Txt>
            <Button title="Link an account" onPress={go('/accounts')} />
            <Button
              title={placing ? `Continue placement (game ${placement.games.length + 1} of ${MIN_GAMES})` : `New here? Play ${MIN_GAMES} quick games`}
              variant="quiet"
              onPress={go('/placement')}
            />
          </Card>
        )}
        {main === 'analyse' && (
          <Card testID="home-analyse">
            <Txt variant="label" color={theme.accent}>
              Start here
            </Txt>
            <Txt variant="title">Let me study your games</Txt>
            <Txt>I’ll find the mistakes that cost you most, then build your training around them.</Txt>
            <AnalyseButtons games={games} unanalysed={unanalysed} started={analyses.size > 0} />
          </Card>
        )}
        {main === 'next' && next && level && (
          <Card testID="home-next">
            <Txt variant="label" color={theme.accent}>
              Next up · {CATEGORY_LABEL[next.category]}
            </Txt>
            <Txt variant="title">{next.title}</Txt>
            <Txt color={theme.textDim}>{next.detail}</Txt>
            <Button title="Start" onPress={go(next.href as Href)} />
          </Card>
        )}

        {analysing ? (
          <Card>
            <Txt testID="home-analysis">
              Studying your games: {queue.finished} of {queue.finished + queue.remaining} done
            </Txt>
            <Meter value={queue.finished / (queue.finished + queue.remaining)} />
          </Card>
        ) : (
          topLeak && (
            <ListGroup>
              <ListRow
                icon="insights"
                title={LEAK_INFO[topLeak.key].title}
                detail={`What costs you most${profile!.games > 1 ? ` in your last ${profile!.games} games` : ''}`}
                onPress={go('/insights')}
                testID="home-analysis"
              />
            </ListGroup>
          )
        )}

        <ListGroup title="Train">
          <ListRow icon="lesson" title="Blunder lessons" detail="Learn from your own mistakes" onPress={go('/train/lessons')} />
          <ListRow icon="puzzle" title="Puzzles" detail="Practice one idea at a time" onPress={go('/train/puzzles')} />
          <ListRow icon="opening" title="Openings" detail="Get your first moves right" onPress={go('/train/openings')} />
          <ListRow icon="endgame" title="Endgames" detail="Finish the games you’re winning" onPress={go('/train/endgames')} />
        </ListGroup>

        <ListGroup title="Play and review">
          <ListRow
            icon="games"
            title="Your games"
            detail={games.length === 0 ? 'Import games to review them' : unanalysed > 0 ? `${games.length} imported, ${unanalysed} not studied yet` : `${games.length} imported`}
            onPress={go(games.length > 0 ? '/games' : '/accounts')}
          />
          <ListRow icon="play" title="Play the bot" detail="Any level, any time control" onPress={go('/play')} />
        </ListGroup>

        <ListGroup title="More">
          <ListRow icon="plan" title="Study plan" detail={level ? `Your focus: ${BAND_GOAL[level.band].toLowerCase()}` : 'Your week, by priority'} onPress={go('/plan')} />
          <ListRow icon="insights" title="Insights" detail="What your games say about you" onPress={go('/insights')} />
          {level && !fromAccount(level) && (
            <ListRow icon="check" title={placement && isRated(placement) ? 'Your placement' : 'Find your level'} detail="Placement games against the bot" onPress={go('/placement')} />
          )}
          <ListRow
            icon="account"
            title="Accounts"
            detail={accounts.length > 0 ? accounts.map((a) => a.username).join(', ') : 'Chess.com and Lichess'}
            onPress={go('/accounts')}
          />
          <ListRow icon="settings" title="Settings" detail={session ? 'Signed in' : configured ? 'Not signed in' : 'Guest mode'} onPress={go('/settings')} />
        </ListGroup>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: space.lg },
  column: { width: '100%', maxWidth: size.column, gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  fill: { flex: 1 },
});
