import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { Color } from 'chess.js';
import { Button } from '../../../components/Button';
import { GameVsBot } from '../../../components/GameVsBot';
import { ENDGAMES } from '../../../lib/endgames';
import type { GameResult } from '../../../lib/placement';
import { logActivity } from '../../../lib/train/log';
import { recordReview } from '../../../lib/train/srs';
import { theme } from '../../../lib/theme';

/** One endgame position, played out against the engine at full strength. */
export default function EndgameDrill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const endgame = ENDGAMES.find((e) => e.id === id);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);

  if (!endgame) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>That drill doesn’t exist.</Text>
      </View>
    );
  }

  const passed = result !== null && (result === 'win' || (endgame.goal === 'draw' && result === 'draw'));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: endgame.title }} />
      <View style={styles.text}>
        <Text style={styles.goal}>{endgame.goal === 'win' ? 'Your task: win.' : 'Your task: hold the draw.'}</Text>
        <Text style={styles.body}>{endgame.lesson}</Text>
      </View>
      <GameVsBot
        key={attempt}
        playerColor={endgame.fen.split(' ')[1] as Color}
        botElo={3190}
        botLabel="Engine · full strength"
        startFen={endgame.fen}
        reservedHeight={430}
        onGameOver={(outcome) => {
          setResult(outcome.result);
          const ok = outcome.result === 'win' || (endgame.goal === 'draw' && outcome.result === 'draw');
          recordReview(`e:${endgame.id}`, ok);
          logActivity('endgame-drill');
        }}
      />
      {result !== null && (
        <View style={styles.text}>
          <Text style={[styles.goal, { color: passed ? theme.accent : theme.danger }]} testID="drill-result">
            {passed
              ? 'Done. It will come back for review in a few days.'
              : endgame.goal === 'win'
                ? 'That one slipped away. Read the idea again and have another go.'
                : 'The draw got away. Read the idea again and have another go.'}
          </Text>
          <Button title="Try again" variant={passed ? 'secondary' : 'primary'} onPress={() => { setResult(null); setAttempt(attempt + 1); }} />
          <Button title="Back to endgames" variant="secondary" onPress={() => router.back()} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  text: { width: '100%', maxWidth: 560, gap: 8 },
  goal: { color: theme.text, fontSize: 17, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 14, lineHeight: 20 },
});
