import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { CoachBubble } from '../../components/CoachBubble';
import { PuzzleBoard } from '../../components/PuzzleBoard';
import { Txt } from '../../components/Txt';
import { useCoachData } from '../../lib/coach/useCoachData';
import { difficultyFor, fetchPuzzle, THEMES, type Puzzle } from '../../lib/train/lichessPuzzles';
import { logActivity } from '../../lib/train/log';
import { size, space, theme as colors } from '../../lib/theme';

/** Room kept for the header, the theme chips, the coach and the buttons. */
const RESERVED = 420;

/** Fresh puzzles by theme, pitched at the player's level. */
export default function Puzzles() {
  const params = useLocalSearchParams<{ theme?: string }>();
  const { loading, level } = useCoachData();
  const [theme, setTheme] = useState(THEMES.some((t) => t.key === params.theme) ? params.theme! : 'mix');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [tally, setTally] = useState({ solved: 0, seen: 0 });
  const request = useRef(0);

  const band = level?.band;
  const load = useCallback(
    async (which: string) => {
      const mine = ++request.current;
      setPuzzle(null);
      setEnded(false);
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
          <Chip key={t.key} title={t.label} on={t.key === theme} onPress={() => setTheme(t.key)} />
        ))}
      </ScrollView>

      {error ? (
        <View style={styles.after}>
          <CoachBubble text={error} testID="puzzle-error" />
          <Button title="Try again" onPress={() => load(theme)} />
        </View>
      ) : !puzzle ? (
        <Txt color={colors.textDim}>Finding you a puzzle…</Txt>
      ) : (
        <>
          <PuzzleBoard
            key={puzzle.id}
            fen={puzzle.fen}
            solution={puzzle.solution}
            lastMove={puzzle.lastMove}
            prompt="Find the best move."
            onDone={(clean) => {
              setTally((t) => ({ solved: t.solved + (clean ? 1 : 0), seen: t.seen + 1 }));
              logActivity('puzzle');
            }}
            onEnd={() => setEnded(true)}
            reservedHeight={RESERVED}
          />
          <View style={styles.after}>
            {ended && (
              <>
                <Button title="Next puzzle" onPress={() => load(theme)} testID="next-puzzle" />
                <Txt variant="small" color={colors.textDim} center testID="puzzle-meta">
                  {tally.solved} of {tally.seen} solved first try · this one is rated {puzzle.rating}
                </Txt>
              </>
            )}
            <Txt
              variant="small"
              color={colors.textMuted}
              center
              accessibilityRole="link"
              onPress={() => Linking.openURL(`https://lichess.org/training/${puzzle.id}`)}
            >
              Puzzle from Lichess
            </Txt>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: space.md, gap: space.lg },
  chips: { flexGrow: 0, maxWidth: '100%' },
  chipRow: { gap: space.sm },
  after: { width: '100%', maxWidth: size.column, gap: space.md },
});
