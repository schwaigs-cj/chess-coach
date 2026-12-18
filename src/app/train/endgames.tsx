import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCoachData } from '../../lib/coach/useCoachData';
import { ENDGAMES } from '../../lib/endgames';
import { TECHNIQUES } from '../../lib/techniques/techniques';
import { loadDeck, type Deck } from '../../lib/train/srs';
import { theme } from '../../lib/theme';

/** Endgame positions to play out against the engine. */
export default function Endgames() {
  const { level } = useCoachData();
  const [deck, setDeck] = useState<Deck>({});
  useFocusEffect(
    useCallback(() => {
      loadDeck().then(setDeck);
    }, []),
  );
  const rating = level?.rating ?? 1000;
  const now = Date.now();

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        <Text style={styles.body}>
          Play each position out against the engine at full strength. Knowing the idea is not enough; you have to be
          able to do it on the board.
        </Text>
        <Text style={styles.label}>Show me how</Text>
        <Text style={styles.dim}>
          The method behind each basic mate, played out by the coach from any position, with the king’s box shown on
          the board.
        </Text>
        {TECHNIQUES.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => router.push(`/train/technique/${t.id}`)}
            style={({ pressed }) => [styles.row, styles.showMe, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            testID="technique-row"
          >
            <Text style={styles.name}>{t.title}</Text>
            <Text style={styles.dim} numberOfLines={2}>
              {t.idea}
            </Text>
          </Pressable>
        ))}
        <Text style={[styles.label, { marginTop: 8 }]}>Drills</Text>
        {ENDGAMES.map((endgame) => {
          const card = deck[`e:${endgame.id}`];
          const state = !card
            ? { text: endgame.from > rating ? `From about ${endgame.from}` : 'New', color: theme.textDim }
            : card.due <= now
              ? { text: 'Due for review', color: theme.grade.inaccuracy }
              : { text: 'Done', color: theme.accent };
          return (
            <Pressable
              key={endgame.id}
              onPress={() => router.push(`/train/endgame/${endgame.id}`)}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              testID="endgame-row"
            >
              <Text style={styles.name}>{endgame.title}</Text>
              <Text style={styles.dim}>{endgame.goal === 'win' ? 'Win it' : 'Hold the draw'}</Text>
              <Text style={[styles.state, { color: state.color }]}>{state.text}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 10 },
  body: { color: theme.text, fontSize: 15, lineHeight: 22, marginBottom: 4 },
  row: { backgroundColor: theme.panel, borderRadius: 12, padding: 14, gap: 3 },
  name: { color: theme.text, fontSize: 16, fontWeight: '700' },
  dim: { color: theme.textDim, fontSize: 13 },
  state: { fontSize: 13, fontWeight: '700' },
  label: { color: theme.accent, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  showMe: { borderLeftWidth: 3, borderLeftColor: theme.accent },
});
