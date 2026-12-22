import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '../components/Button';
import { ListGroup, ListRow } from '../components/Card';
import { Icon } from '../components/Icon';
import { Sky } from '../components/Sky';
import { Txt } from '../components/Txt';
import { useAuth } from '../lib/auth';
import { LEAK_INFO } from '../lib/coach/advice';
import { BAND_GOAL, fromAccount } from '../lib/coach/level';
import { useCoachData } from '../lib/coach/useCoachData';
import { isRated } from '../lib/placement';
import { radius, size, space, theme } from '../lib/theme';

/** Everything that isn't training: who you are, your games and progress, then the app itself. */
export default function Menu() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { configured, session } = useAuth();
  const { games, analyses, accounts, placement, profile, level } = useCoachData();
  const unanalysed = games.length - analyses.size;
  const topLeak = profile?.leaks[0];
  const go = (href: Href) => () => router.push(href);

  return (
    <View style={styles.screen}>
      <Sky width={width} height={height} horizon={0.8} glowX={0.2} glowY={0.12} floor={0.6} clear={0.6} />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.column}>
          <View style={styles.top}>
            <Txt variant="headline" accessibilityRole="header">
              Menu
            </Txt>
            <IconButton icon="close" label="Close menu" onPress={() => router.dismissTo('/')} testID="menu-close" />
          </View>
          <Pressable onPress={go('/accounts')} accessibilityRole="button" testID="menu-account" style={({ pressed }) => [styles.you, pressed && styles.pressed]}>
            <View style={styles.face}>
              <Icon name="account" color={theme.accentText} size={size.tileIcon} />
            </View>
            <View style={styles.fill}>
              <Txt variant="title" numberOfLines={1}>
                {accounts.length > 0 ? accounts.map((a) => a.username).join(', ') : 'Link your account'}
              </Txt>
              <Txt variant="small" color={theme.textDim} numberOfLines={1}>
                {accounts.length === 0 ? 'Chess.com or Lichess' : level && fromAccount(level) ? `${level.source} ${level.rating}` : 'Your linked accounts'}
              </Txt>
            </View>
            <Icon name="chevron" color={theme.textMuted} size={size.badge} />
          </Pressable>
          <ListGroup title="Your chess">
            <ListRow
              icon="games"
              color={theme.feature.openings}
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
              color={theme.feature.review}
              title="Insights"
              detail={topLeak ? `Top leak: ${LEAK_INFO[topLeak.key].title.toLowerCase()}` : 'What your games say about you'}
              onPress={go('/insights')}
            />
            <ListRow
              icon="plan"
              color={theme.feature.lessons}
              title="Study plan"
              detail={level ? `Focus: ${BAND_GOAL[level.band].toLowerCase()}` : 'Your week, by priority'}
              onPress={go('/plan')}
            />
            {!fromAccount(level) && (
              <ListRow
                icon="check"
                color={theme.feature.endgames}
                title={placement && isRated(placement) ? 'Your placement' : 'Find your level'}
                detail="Placement games against the bot"
                onPress={go('/placement')}
              />
            )}
          </ListGroup>
          <ListGroup title="App">
            <ListRow
              icon="settings"
              title="Settings"
              detail={session ? 'Signed in' : configured ? 'Not signed in' : 'Guest mode'}
              onPress={go('/settings')}
            />
            <ListRow icon="play" color={theme.feature.play} title="Take the tour" detail="See what each part of the app does" onPress={go('/welcome')} testID="menu-tour" />
          </ListGroup>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.ink },
  scroll: { alignItems: 'center', paddingHorizontal: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  you: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  face: { width: size.button, height: size.button, borderRadius: radius.pill, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  pressed: { opacity: 0.7 },
  column: { width: '100%', maxWidth: size.column, gap: space.xl },
});
