import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Color } from 'chess.js';
import { Button } from '../components/Button';
import { GameVsBot, type TimeControl } from '../components/GameVsBot';
import { levelOf } from '../lib/coach/level';
import { getAllGames } from '../lib/gameStore';
import { loadAccounts } from '../lib/import';
import { loadPlacement } from '../lib/placement';
import { logActivity } from '../lib/train/log';
import { theme } from '../lib/theme';

// The standard online time controls: minutes + seconds added per move.
const TIME_CONTROLS: { label: string; value: TimeControl | undefined }[] = [
  { label: '1 min', value: { minutes: 1, increment: 0 } },
  { label: '3 min', value: { minutes: 3, increment: 0 } },
  { label: '3 | 2', value: { minutes: 3, increment: 2 } },
  { label: '5 min', value: { minutes: 5, increment: 0 } },
  { label: '10 min', value: { minutes: 10, increment: 0 } },
  { label: '15 | 10', value: { minutes: 15, increment: 10 } },
  { label: '30 min', value: { minutes: 30, increment: 0 } },
  { label: 'No clock', value: undefined },
];
const DEFAULT_TIME = 4; // 10 min

const MIN_LEVEL = 400;
const MAX_LEVEL = 2800;

/** Casual games: pick the bot's level, take moves back, play either colour. */
export default function Play() {
  const [level, setLevel] = useState(1000);
  const [color, setColor] = useState<Color>('w');
  const [time, setTime] = useState(DEFAULT_TIME);
  const [gameId, setGameId] = useState(0);

  // Start at the player's rating once they have one: a linked account's, or the placement estimate.
  useEffect(() => {
    Promise.all([loadAccounts(), loadPlacement(), getAllGames()]).then(([accounts, placement, games]) => {
      const found = levelOf(Object.values(accounts), placement, games);
      if (found) {
        setLevel(Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Math.round(found.rating / 100) * 100)));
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
      <GameVsBot
        key={gameId}
        playerColor={color}
        botElo={level}
        timeControl={TIME_CONTROLS[time].value}
        reservedHeight={440}
        onGameOver={() => logActivity('game-played')}
      />
      <View style={styles.controls}>
        <View style={styles.chips}>
          {TIME_CONTROLS.map((option, i) => (
            <Pressable
              key={option.label}
              onPress={() => i !== time && restart(() => setTime(i))}
              style={[styles.chip, i === time && styles.chipOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: i === time }}
            >
              <Text style={[styles.chipText, i === time && styles.chipTextOn]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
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
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: { color: theme.text, fontSize: 22, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: theme.surface },
  chipOn: { backgroundColor: theme.accent },
  chipText: { color: theme.textDim, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: theme.accentText },
  row: { flexDirection: 'row', gap: 10 },
  cell: { flex: 1 },
});
