import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button } from '../../components/Button';
import { PuzzleBoard } from '../../components/PuzzleBoard';
import { useCoachData } from '../../lib/coach/useCoachData';
import { difficultyFor, fetchPuzzle, THEMES, type Puzzle } from '../../lib/train/lichessPuzzles';
import { logActivity } from '../../lib/train/log';
import { theme as colors } from '../../lib/theme';

/** Fresh puzzles by theme, pitched at the player's level. */
export default function Puzzles() {
  const params = useLocalSearchParams<{ theme?: string }>();
  const { loading, level } = useCoachData();
  const [theme, setTheme] = useState(THEMES.some((t) => t.key === params.theme) ? params.theme! : 'mix');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<boolean | null>(null);
  const [tally, setTally] = useState({ solved: 0, seen: 0 });
  const request = useRef(0);

  const band = level?.band;
  const load = useCallback(
    async (which: string) => {
      const mine = ++request.current;
      setPuzzle(null);
      setOutcome(null);
      setError(null);
      try {
        const next = await fetchPuzzle(which, difficultyFor(band));
        if (mine === request.current) setPuzzle(next);
      } catch {
        if (mine === request.current) setError("Couldn't load a puzzle. Check your connection and try again.");
      }
    },
    [band],
  );

  useEffect(() => {
    if (!loading) load(theme);
  }, [loading, theme, load]);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipRow}>
        {THEMES.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTheme(t.key)}
            style={[styles.chip, t.key === theme && styles.chipOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: t.key === theme }}
          >
            <Text style={[styles.chipText, t.key === theme && styles.chipTextOn]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {error ? (
        <View style={styles.after}>
          <Text style={styles.body}>{error}</Text>
          <Button title="Try again" onPress={() => load(theme)} />
        </View>
      ) : !puzzle ? (
        <Text style={styles.dim}>Loading a puzzle…</Text>
      ) : (
        <>
          <PuzzleBoard
            key={puzzle.id}
            fen={puzzle.fen}
            solution={puzzle.solution}
            lastMove={puzzle.lastMove}
            prompt="Find the best move."
            onDone={(clean) => {
              setOutcome(clean);
              setTally((t) => ({ solved: t.solved + (clean ? 1 : 0), seen: t.seen + 1 }));
              logActivity('puzzle');
            }}
            reservedHeight={360}
          />
          <View style={styles.after}>
            {outcome !== null && (
              <>
                <Text style={styles.dim} testID="puzzle-meta">
                  Puzzle rating {puzzle.rating} · {tally.solved} of {tally.seen} first try this session
                </Text>
                <Button title="Next puzzle" onPress={() => load(theme)} />
              </>
            )}
            <Pressable onPress={() => Linking.openURL(`https://lichess.org/training/${puzzle.id}`)}>
              <Text style={styles.credit}>Puzzle {puzzle.id} from Lichess</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 10 },
  chips: { flexGrow: 0, maxWidth: '100%' },
  chipRow: { gap: 8, paddingHorizontal: 4 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 14, fontWeight: '700' },
  chipTextOn: { color: colors.accentText },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  dim: { color: colors.textDim, fontSize: 14 },
  credit: { color: colors.textDim, fontSize: 12, textAlign: 'center', textDecorationLine: 'underline' },
  after: { width: '100%', maxWidth: 560, gap: 10 },
});
