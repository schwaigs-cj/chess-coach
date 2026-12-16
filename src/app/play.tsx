import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Color } from 'chess.js';
import { Button } from '../components/Button';
import { GameVsBot } from '../components/GameVsBot';
import { isRated, loadPlacement } from '../lib/placement';
import { theme } from '../lib/theme';

const MIN_LEVEL = 400;
const MAX_LEVEL = 2800;

/** Casual games: pick the bot's level, take moves back, play either colour. */
export default function Play() {
  const [level, setLevel] = useState(1000);
  const [color, setColor] = useState<Color>('w');
  const [gameId, setGameId] = useState(0);

  // Start at the player's estimated rating once they have one.
  useEffect(() => {
    loadPlacement().then((p) => {
      if (p && isRated(p)) {
        setLevel(Math.round(p.estimate / 100) * 100);
        setGameId((n) => n + 1);
      }
    });
  }, []);

  function restart(change?: () => void) {
    change?.();
    setGameId((n) => n + 1);
  }

  const step = (delta: number) =>
    restart(() => setLevel((l) => Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, l + delta))));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <GameVsBot key={gameId} playerColor={color} botElo={level} reservedHeight={380} />
      <View style={styles.controls}>
        <View style={styles.level}>
          <Pressable onPress={() => step(-100)} style={styles.stepper} accessibilityLabel="Easier bot">
            <Text style={styles.stepperText}>−</Text>
          </Pressable>
          <Text style={styles.levelText}>Bot level {level}</Text>
          <Pressable onPress={() => step(100)} style={styles.stepper} accessibilityLabel="Stronger bot">
            <Text style={styles.stepperText}>+</Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <View style={styles.cell}>
            <Button
              title={`Play as ${color === 'w' ? 'Black' : 'White'}`}
              variant="secondary"
              onPress={() => restart(() => setColor((c) => (c === 'w' ? 'b' : 'w')))}
            />
          </View>
          <View style={styles.cell}>
            <Button title="New game" variant="secondary" onPress={() => restart()} />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 12 },
  controls: { width: '100%', maxWidth: 600, gap: 10 },
  level: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  levelText: { color: theme.text, fontSize: 16, fontWeight: '700' },
  stepper: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#45423e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: { color: theme.text, fontSize: 22, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1 },
});
