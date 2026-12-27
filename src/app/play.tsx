import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Color } from 'chess.js';
import { Button, IconButton } from '../components/Button';
import { Chip } from '../components/Chip';
import { GameVsBot, type TimeControl } from '../components/GameVsBot';
import { Txt } from '../components/Txt';
import { levelOf } from '../lib/coach/level';
import { getAllGames } from '../lib/gameStore';
import { loadAccounts } from '../lib/import';
import { loadPlacement } from '../lib/placement';
import { logActivity } from '../lib/train/log';
import { size, space, theme } from '../lib/theme';

// The standard online time controls: minutes + seconds added per move.
const TIME_CONTROLS: { label: string; value: TimeControl | undefined }[] = [
  { label: '1 min', value: { minutes: 1, increment: 0 } },
  { label: '3 min', value: { minutes: 3, increment: 0 } },
  { label: '3 + 2', value: { minutes: 3, increment: 2 } },
  { label: '5 min', value: { minutes: 5, increment: 0 } },
  { label: '10 min', value: { minutes: 10, increment: 0 } },
  { label: '15 + 10', value: { minutes: 15, increment: 10 } },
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
        <View style={styles.level}>
          <View style={styles.fill}>
            <Txt variant="heading">Bot level {level}</Txt>
            <Txt variant="small" color={theme.textDim}>
              Changing the setup starts a new game
            </Txt>
          </View>
          <View style={styles.stepper}>
            <IconButton filled icon="minus" label="Easier bot" onPress={() => step(-100)} disabled={level <= MIN_LEVEL} />
          </View>
          <View style={styles.stepper}>
            <IconButton filled icon="plus" label="Stronger bot" onPress={() => step(100)} disabled={level >= MAX_LEVEL} />
          </View>
        </View>
        <View style={styles.chips}>
          <Chip title="White" on={color === 'w'} onPress={() => color !== 'w' && restart(() => setColor('w'))} />
          <Chip title="Black" on={color === 'b'} onPress={() => color !== 'b' && restart(() => setColor('b'))} />
        </View>
        <View style={styles.chips}>
          {TIME_CONTROLS.map((option, i) => (
            <Chip key={option.label} title={option.label} on={i === time} onPress={() => i !== time && restart(() => setTime(i))} />
          ))}
        </View>
        <Button title="New game" variant="secondary" onPress={() => restart()} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', paddingHorizontal: space.md, paddingBottom: space.xxl, gap: space.xl },
  controls: { width: '100%', maxWidth: size.column, gap: space.lg },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  stepper: { width: size.button, flexDirection: 'row' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
