import { ScrollView, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ListGroup, ListRow } from '../components/Card';
import { useAuth } from '../lib/auth';
import { LEAK_INFO } from '../lib/coach/advice';
import { BAND_GOAL, fromAccount } from '../lib/coach/level';
import { useCoachData } from '../lib/coach/useCoachData';
import { isRated } from '../lib/placement';
import { size, space } from '../lib/theme';

/** Everything that isn't training: your games and progress, then the app itself. */
export default function Menu() {
  const { configured, session } = useAuth();
  const { games, analyses, accounts, placement, profile, level } = useCoachData();
  const unanalysed = games.length - analyses.size;
  const topLeak = profile?.leaks[0];
  const go = (href: Href) => () => router.push(href);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <ListGroup title="Your chess">
          <ListRow
            icon="games"
            title="Your games"
            detail={
              games.length === 0
                ? 'Import games to review them'
                : unanalysed > 0
                  ? `${games.length} imported, ${unanalysed} not studied yet`
                  : `${games.length} imported`
            }
            onPress={go(games.length > 0 ? '/games' : '/accounts')}
          />
          <ListRow
            icon="insights"
            title="Insights"
            detail={topLeak ? `Costs you most: ${LEAK_INFO[topLeak.key].title.toLowerCase()}` : 'What your games say about you'}
            onPress={go('/insights')}
          />
          <ListRow
            icon="plan"
            title="Study plan"
            detail={level ? `Your focus: ${BAND_GOAL[level.band].toLowerCase()}` : 'Your week, by priority'}
            onPress={go('/plan')}
          />
          {!fromAccount(level) && (
            <ListRow
              icon="check"
              title={placement && isRated(placement) ? 'Your placement' : 'Find your level'}
              detail="Placement games against the bot"
              onPress={go('/placement')}
            />
          )}
        </ListGroup>
        <ListGroup title="App">
          <ListRow
            icon="account"
            title="Accounts"
            detail={accounts.length > 0 ? accounts.map((a) => a.username).join(', ') : 'Chess.com and Lichess'}
            onPress={go('/accounts')}
          />
          <ListRow
            icon="settings"
            title="Settings"
            detail={session ? 'Signed in' : configured ? 'Not signed in' : 'Guest mode'}
            onPress={go('/settings')}
          />
          <ListRow icon="replay" title="Take the tour" detail="See what each part of the app does" onPress={go('/welcome')} testID="menu-tour" />
        </ListGroup>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: space.lg },
  column: { width: '100%', maxWidth: size.column, gap: space.xl },
});
