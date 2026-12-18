import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCoachData } from '../../lib/coach/useCoachData';
import { linesFor, OPENINGS, type OpeningLine } from '../../lib/openings/library';
import { loadDeck, type Deck } from '../../lib/train/srs';
import { theme } from '../../lib/theme';

function status(line: OpeningLine, deck: Deck, now: number) {
  const card = deck[`o:${line.id}`];
  if (!card) return { text: 'New', color: theme.textDim };
  if (card.due <= now) return { text: 'Due for review', color: theme.grade.inaccuracy };
  const days = Math.max(1, Math.round((card.due - now) / 86_400_000));
  return { text: `Learned · again in ${days} day${days === 1 ? '' : 's'}`, color: theme.accent };
}

function Row({ line, deck, note }: { line: OpeningLine; deck: Deck; note?: string }) {
  const state = status(line, deck, Date.now());
  return (
    <Pressable
      onPress={() => router.push(`/train/opening/${line.id}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      testID="opening-row"
    >
      <Text style={styles.name}>{line.name}</Text>
      <Text style={styles.dim}>
        You play {line.side === 'w' ? 'White' : 'Black'} · {Math.ceil(line.moves.split(' ').length / 2)} moves
        {note ? ` · ${note}` : ''}
      </Text>
      <Text style={[styles.state, { color: state.color }]}>{state.text}</Text>
    </Pressable>
  );
}

/** The opening library, with the lines that matter for this player first. */
export default function Openings() {
  const { profile, level } = useCoachData();
  const [deck, setDeck] = useState<Deck>({});
  useFocusEffect(
    useCallback(() => {
      loadDeck().then(setDeck);
    }, []),
  );

  // Lines from openings the player actually reaches, weakest results first.
  const personal = useMemo(() => {
    const picks: { line: OpeningLine; note: string }[] = [];
    for (const opening of profile?.openings ?? []) {
      for (const line of linesFor(opening.name, opening.color)) {
        if (picks.some((p) => p.line.id === line.id)) continue;
        picks.push({ line, note: `${opening.games} of your games, scoring ${opening.score.toFixed(0)}%` });
      }
    }
    return picks.slice(0, 5);
  }, [profile]);

  const rating = level?.rating ?? 1000;
  const shown = new Set(personal.map((p) => p.line.id));
  const rest = OPENINGS.filter((line) => !shown.has(line.id));
  const now = rest.filter((line) => line.from <= rating);
  const later = rest.filter((line) => line.from > rating);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        {rating < 600 && (
          <Text style={styles.body}>
            At your level, opening study pays back less than anything else. Learn the first three lines here and spend
            the rest of your time on puzzles.
          </Text>
        )}
        {personal.length > 0 && (
          <>
            <Text style={styles.heading}>From your own games</Text>
            {personal.map(({ line, note }) => (
              <Row key={line.id} line={line} deck={deck} note={note} />
            ))}
          </>
        )}
        <Text style={styles.heading}>{personal.length > 0 ? 'More for your level' : 'For your level'}</Text>
        {now.map((line) => (
          <Row key={line.id} line={line} deck={deck} />
        ))}
        {later.length > 0 && <Text style={styles.heading}>For later</Text>}
        {later.map((line) => (
          <Row key={line.id} line={line} deck={deck} note={`from about ${line.from}`} />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 10 },
  heading: { color: theme.text, fontSize: 20, fontWeight: '800', marginTop: 10 },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
  row: { backgroundColor: theme.panel, borderRadius: 12, padding: 14, gap: 3 },
  name: { color: theme.text, fontSize: 16, fontWeight: '700' },
  dim: { color: theme.textDim, fontSize: 13 },
  state: { fontSize: 13, fontWeight: '700' },
});
