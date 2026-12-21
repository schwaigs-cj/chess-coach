import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { Color } from 'chess.js';
import { Button } from '../../../components/Button';
import { GameVsBot } from '../../../components/GameVsBot';
import { ENDGAMES, type Endgame } from '../../../lib/endgames';
import { fromFen } from '../../../lib/techniques/boxMate';
import { techniqueForEndgame } from '../../../lib/techniques/techniques';
import type { GameResult } from '../../../lib/placement';
import { logActivity } from '../../../lib/train/log';
import { recordReview } from '../../../lib/train/srs';
import { theme } from '../../../lib/theme';

/** One endgame position, played out against the engine at full strength. */
export default function EndgameDrillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Keyed by id so moving to the next position starts fresh.
  return <EndgameDrill key={id} id={id} />;
}

function EndgameDrill({ id }: { id: string }) {
  const at = ENDGAMES.findIndex((e) => e.id === id);
  const endgame = ENDGAMES[at];
  const next = ENDGAMES[at + 1] as Endgame | undefined;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [fen, setFen] = useState<string | null>(null);

  if (!endgame) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>That drill doesn’t exist.</Text>
      </View>
    );
  }

  const technique = techniqueForEndgame(endgame.id);
  // "Show me from here" works while the position is still a plain box mate.
  const here = fen && fen !== endgame.fen && fromFen(fen) ? fen : null;
  const showMe = (from?: string | null) =>
    technique && router.push({ pathname: '/train/technique/[id]', params: { id: technique.id, ...(from ? { fen: from } : {}) } });

  const passed = result !== null && (result === 'win' || (endgame.goal === 'draw' && result === 'draw'));

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: endgame.title }} />
      <View style={styles.text}>
        <Text style={styles.goal}>{endgame.goal === 'win' ? 'Your task: win.' : 'Your task: hold the draw.'}</Text>
        <Text style={styles.body}>{endgame.lesson}</Text>
        {technique && (
          <View style={styles.links}>
            <Pressable onPress={() => showMe()} accessibilityRole="button" testID="show-me">
              <Text style={styles.link}>Show me how</Text>
            </Pressable>
            {here && result === null && (
              <Pressable onPress={() => showMe(here)} accessibilityRole="button" testID="show-me-here">
                <Text style={styles.link}>Show me from here</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
      <GameVsBot
        key={attempt}
        playerColor={endgame.fen.split(' ')[1] as Color}
        botElo={3190}
        botLabel="Engine · full strength"
        startFen={endgame.fen}
        onPosition={setFen}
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
          {technique && !passed && <Button title="Show me how" variant="primary" onPress={() => showMe()} />}
          <Button title="Try again" variant={passed || technique ? 'secondary' : 'primary'} onPress={() => { setResult(null); setFen(null); setAttempt(attempt + 1); }} />
          {next && <NextButton next={next} primary={passed} />}
          <Button title="Back to endgames" variant="secondary" onPress={() => router.back()} />
        </View>
      )}
      {result === null && next && (
        <View style={styles.text}>
          <NextButton next={next} />
        </View>
      )}
    </ScrollView>
  );
}

/** Swap this drill for the next position in the list, so Back still returns to the list. */
function NextButton({ next, primary }: { next: Endgame; primary?: boolean }) {
  return (
    <Button
      title={`Next: ${next.title}`}
      variant={primary ? 'primary' : 'secondary'}
      onPress={() => router.replace(`/train/endgame/${next.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  text: { width: '100%', maxWidth: 560, gap: 8 },
  goal: { color: theme.text, fontSize: 17, fontWeight: '800' },
  body: { color: theme.textDim, fontSize: 14, lineHeight: 20 },
  links: { flexDirection: 'row', gap: 20 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700', paddingVertical: 4 },
});
