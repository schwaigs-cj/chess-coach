import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { ListGroup, ListRow } from '../components/Card';
import { StepBar } from '../components/LessonBits';
import { GameVsBot } from '../components/GameVsBot';
import { Screen, Section } from '../components/Screen';
import { Txt } from '../components/Txt';
import {
  canPlayMore,
  isRated,
  LEVELS,
  loadPlacement,
  margin,
  MAX_GAMES,
  MIN_GAMES,
  nextBotElo,
  nextColor,
  recordGame,
  savePlacement,
  startPlacement,
  type GameResult,
  type Placement,
} from '../lib/placement';
import { fromAccount, levelOf, type Level } from '../lib/coach/level';
import { getAllGames } from '../lib/gameStore';
import { loadAccounts } from '../lib/import';
import { syncPlacement } from '../lib/sync';
import { size, space, theme } from '../lib/theme';

type Phase = 'loading' | 'intro' | 'game' | 'between' | 'result';

const OUTCOME: Record<GameResult, string> = { win: 'You won', loss: 'You lost', draw: 'Draw' };

export default function PlacementScreen() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [placement, setPlacement] = useState<Placement | null>(null);
  // How many games this run aims for: 3, or 5 if the player asks for more.
  const [target, setTarget] = useState(MIN_GAMES);
  // A rating from a linked Chess.com or Lichess account makes these games optional.
  const [linked, setLinked] = useState<Level | null>(null);

  useEffect(() => {
    Promise.all([loadAccounts(), getAllGames()]).then(([accounts, games]) => {
      const level = levelOf(Object.values(accounts), null, games);
      if (fromAccount(level)) setLinked(level);
    });
    loadPlacement().then((saved) => {
      setPlacement(saved);
      if (!saved) setPhase('intro');
      else if (isRated(saved)) {
        setTarget(Math.max(MIN_GAMES, saved.games.length));
        setPhase('result');
      } else setPhase('game');
    });
  }, []);

  function begin(seed: number) {
    const fresh = startPlacement(seed);
    setPlacement(fresh);
    setTarget(MIN_GAMES);
    savePlacement(fresh);
    setPhase('game');
  }

  // Read through a ref so the callback stays stable while a game is running.
  const latest = useRef(placement);
  latest.current = placement;

  const onGameOver = useCallback(({ result, pgn }: { result: GameResult; pgn: string }) => {
    const current = latest.current;
    if (!current) return;
    const game = { botElo: nextBotElo(current), color: nextColor(current), result, pgn };
    const updated = recordGame(current, game);
    setPlacement(updated);
    savePlacement(updated);
    syncPlacement(updated, game);
    setPhase('between');
  }, []);

  function startOver() {
    savePlacement(null);
    setPlacement(null);
    setPhase('intro');
  }

  if (phase === 'loading') return <View />;

  if (phase === 'intro' || !placement) {
    return (
      <Screen>
        <View style={styles.intro}>
          <Txt variant="headline" accessibilityRole="header">
            Find your level
          </Txt>
          {linked ? (
            <Txt color={theme.textDim} testID="placement-linked">
              You can skip this. Your level is already {linked.rating}, from your {linked.source} rating.
            </Txt>
          ) : (
            <Txt color={theme.textDim}>
              Already play on Chess.com or Lichess? Link your account and your rating sets your level. No test needed.
            </Txt>
          )}
        </View>
        {linked ? (
          <Button title="Back to your coach" onPress={() => router.replace('/')} />
        ) : (
          <Button title="Link an account" onPress={() => router.push('/accounts')} />
        )}
        <Section
          title={`Or play ${MIN_GAMES} games`}
          note="The bot adjusts to you as you go. Pick where to start. It only sets the first opponent."
        />
        <ListGroup plain>
          {LEVELS.map((level) => (
            <ListRow key={level.seed} title={level.label} detail={level.detail} onPress={() => begin(level.seed)} />
          ))}
        </ListGroup>
      </Screen>
    );
  }

  if (phase === 'result') {
    const low = placement.estimate - margin(placement);
    const high = placement.estimate + margin(placement);
    return (
      <Screen>
        <View>
          <Txt variant="heading" color={theme.textDim}>
            Your estimated rating
          </Txt>
          <Txt variant="hero" testID="rating">
            {placement.estimate}
          </Txt>
          <Txt color={theme.textDim}>
            Likely between {low} and {high}. It comes from {placement.games.length} games, so treat it as a starting point.
          </Txt>
        </View>
        <Section title="Your games" />
        {placement.games.map((g, i) => (
          <View key={i} style={styles.result}>
            <Txt style={styles.fill}>
              As {g.color === 'w' ? 'White' : 'Black'} against a {g.botElo} bot
            </Txt>
            <Txt variant="label" color={g.result === 'win' ? theme.accent : g.result === 'loss' ? theme.blunder : theme.textDim}>
              {OUTCOME[g.result]}
            </Txt>
          </View>
        ))}
        <View style={styles.next}>
          {canPlayMore(placement) && (
            <>
              <Txt color={theme.textDim}>Play {MAX_GAMES - placement.games.length} more for a sharper estimate.</Txt>
              <Button
                title="Keep playing"
                onPress={() => {
                  setTarget(MAX_GAMES);
                  setPhase('game');
                }}
              />
            </>
          )}
          <Button title="Done" variant={canPlayMore(placement) ? 'secondary' : 'primary'} onPress={() => router.back()} />
          <Button title="Start over" variant="quiet" onPress={startOver} />
        </View>
      </Screen>
    );
  }

  // 'game' shows the next game; 'between' keeps the finished board on screen.
  const finished = phase === 'between';
  const gameNumber = finished ? placement.games.length : placement.games.length + 1;
  const lastGame = placement.games[placement.games.length - 1];
  const done = placement.games.length >= target;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.progress}>
        <Txt variant="heading">
          Game {gameNumber} of {target}
        </Txt>
        <StepBar total={target} done={placement.games.length} />
      </View>
      <GameVsBot
        key={gameNumber}
        playerColor={finished ? lastGame.color : nextColor(placement)}
        botElo={finished ? lastGame.botElo : nextBotElo(placement)}
        rated
        reservedHeight={400}
        onGameOver={onGameOver}
      />
      {finished && (
        <View style={styles.between}>
          <Txt color={theme.textDim}>
            {OUTCOME[lastGame.result]}. Your estimate so far is {placement.estimate}.
          </Txt>
          <Button title={done ? 'See your rating' : 'Next game'} onPress={() => setPhase(done ? 'result' : 'game')} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', paddingHorizontal: space.md, paddingBottom: space.xxl, gap: space.sm },
  intro: { gap: space.xs },
  result: { flexDirection: 'row', gap: space.md },
  fill: { flex: 1 },
  next: { gap: space.md, marginTop: space.md },
  progress: { width: '100%', maxWidth: size.column, gap: space.sm },
  between: { width: '100%', maxWidth: size.column, gap: space.md },
});
