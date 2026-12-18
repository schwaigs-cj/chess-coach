import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { GameVsBot } from '../components/GameVsBot';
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
import { theme } from '../lib/theme';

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

  if (phase === 'loading') return <View style={styles.screen} />;

  if (phase === 'intro' || !placement) {
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.column}>
          <Text style={styles.title}>Find your level</Text>
          {linked ? (
            <View style={styles.notice} testID="placement-linked">
              <Text style={styles.noticeTitle}>You can skip this</Text>
              <Text style={styles.body}>
                Your level is already set at {linked.rating} from your {linked.source} rating. Placement games are
                optional.
              </Text>
              <Button title="Back to your coach" onPress={() => router.replace('/')} />
            </View>
          ) : (
            <View style={styles.notice}>
              <Text style={styles.noticeTitle}>Already play on Chess.com or Lichess?</Text>
              <Text style={styles.body}>Link your account instead. Your rating and games set your level, no test needed.</Text>
              <Button title="Link an account" onPress={() => router.push('/accounts')} />
            </View>
          )}
          <Text style={styles.body}>
            Play {MIN_GAMES} games against a bot that adjusts to you. Pick where to start; it only sets
            the first opponent.
          </Text>
          {LEVELS.map((level) => (
            <Pressable
              key={level.seed}
              onPress={() => begin(level.seed)}
              style={({ pressed }) => [styles.option, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
            >
              <Text style={styles.optionTitle}>{level.label}</Text>
              <Text style={styles.optionDetail}>{level.detail}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    );
  }

  if (phase === 'result') {
    const low = placement.estimate - margin(placement);
    const high = placement.estimate + margin(placement);
    return (
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.column}>
          <Text style={styles.body}>Your estimated rating</Text>
          <Text style={styles.rating} testID="rating">
            {placement.estimate}
          </Text>
          <Text style={styles.body}>
            Likely between {low} and {high}. This comes from {placement.games.length} games, so treat it
            as a starting point; linking your Chess.com or Lichess account will sharpen it.
          </Text>
          <View style={styles.history}>
            {placement.games.map((g, i) => (
              <Text key={i} style={styles.historyRow}>
                Game {i + 1} · {g.color === 'w' ? 'White' : 'Black'} vs bot {g.botElo} · {OUTCOME[g.result]}
              </Text>
            ))}
          </View>
          {canPlayMore(placement) && (
            <Button
              title={`Play ${MAX_GAMES - placement.games.length} more for a sharper estimate`}
              onPress={() => {
                setTarget(MAX_GAMES);
                setPhase('game');
              }}
            />
          )}
          <Button title="Done" variant={canPlayMore(placement) ? 'secondary' : 'primary'} onPress={() => router.back()} />
          <Button title="Start over" variant="secondary" onPress={startOver} />
        </View>
      </ScrollView>
    );
  }

  // 'game' shows the next game; 'between' keeps the finished board on screen.
  const finished = phase === 'between';
  const gameNumber = finished ? placement.games.length : placement.games.length + 1;
  const lastGame = placement.games[placement.games.length - 1];
  const done = placement.games.length >= target;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.progress}>
        Game {gameNumber} of {target}
      </Text>
      <GameVsBot
        key={gameNumber}
        playerColor={finished ? lastGame.color : nextColor(placement)}
        botElo={finished ? lastGame.botElo : nextBotElo(placement)}
        rated
        reservedHeight={360}
        onGameOver={onGameOver}
      />
      {finished && (
        <View style={styles.between}>
          <Text style={styles.body}>
            {OUTCOME[lastGame.result]}. Estimate so far: {placement.estimate}
          </Text>
          <Button
            title={done ? 'See your rating' : 'Next game'}
            onPress={() => setPhase(done ? 'result' : 'game')}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  column: { width: '100%', maxWidth: 440, gap: 14, marginTop: 20, paddingHorizontal: 12 },
  title: { color: theme.text, fontSize: 28, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 16, lineHeight: 23 },
  notice: { backgroundColor: theme.panel, borderRadius: 10, padding: 16, gap: 10, borderLeftWidth: 4, borderLeftColor: theme.accent },
  noticeTitle: { color: theme.text, fontSize: 17, fontWeight: '800' },
  option: { backgroundColor: theme.panel, borderRadius: 10, padding: 16, gap: 4 },
  optionTitle: { color: theme.text, fontSize: 17, fontWeight: '700' },
  optionDetail: { color: theme.textDim, fontSize: 14 },
  rating: { color: theme.text, fontSize: 64, fontWeight: '800' },
  history: { gap: 6 },
  historyRow: { color: theme.textDim, fontSize: 14 },
  progress: { color: theme.text, fontSize: 16, fontWeight: '700' },
  between: { width: '100%', maxWidth: 600, gap: 10 },
});
