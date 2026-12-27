import { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { PositionRow } from '../../components/PositionRow';
import { Screen, Section } from '../../components/Screen';
import { Txt } from '../../components/Txt';
import { useCoachData } from '../../lib/coach/useCoachData';
import { openingOrder, type OpeningLine } from '../../lib/openings/library';
import { openingScene } from '../../lib/scenes/scenes';
import { loadDeck, type Deck } from '../../lib/train/srs';
import { theme } from '../../lib/theme';

/** Where the player stands with a line. Nothing for one they haven't tried. */
function status(line: OpeningLine, deck: Deck, now: number) {
  const card = deck[`o:${line.id}`];
  if (!card) return undefined;
  if (card.due <= now) return { text: 'Due for review', color: theme.lesson };
  const days = Math.max(1, Math.round((card.due - now) / 86_400_000));
  return { text: `Learned. Back in ${days} day${days === 1 ? '' : 's'}`, color: theme.accent };
}

function Row({ line, deck, note }: { line: OpeningLine; deck: Deck; note?: string }) {
  return (
    <PositionRow
      scene={openingScene(line)}
      tone={theme.room.openings}
      title={line.name}
      detail={`${Math.ceil(line.moves.split(' ').length / 2)} moves as ${line.side === 'w' ? 'White' : 'Black'}${note ? `, ${note}` : ''}`}
      state={status(line, deck, Date.now())}
      onPress={() => router.push(`/train/opening/${line.id}`)}
      testID="opening-row"
    />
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

  const rating = level?.rating ?? 1000;
  // Lines from openings the player actually reaches come first, weakest results first.
  const { personal, now, later } = useMemo(() => openingOrder(profile?.openings ?? [], rating), [profile, rating]);

  return (
    <Screen gap="sm">
      {rating < 600 && (
        <Txt color={theme.textDim}>
          At your level, opening study pays back less than anything else. Learn the first three lines here and spend the
          rest of your time on puzzles.
        </Txt>
      )}
      {personal.length > 0 && (
        <>
          <Section title="From your own games" />
          {personal.map(({ line, note }) => (
            <Row key={line.id} line={line} deck={deck} note={note} />
          ))}
        </>
      )}
      {now.length > 0 && (
        <>
          <Section title={personal.length > 0 ? 'More for your level' : 'For your level'} />
          {now.map((line) => (
            <Row key={line.id} line={line} deck={deck} />
          ))}
        </>
      )}
      {later.length > 0 && (
        <>
          <Section title={now.length + personal.length > 0 ? 'For later' : 'Opening lines'} />
          {later.map((line) => (
            <Row key={line.id} line={line} deck={deck} note={`for ${line.from} and up`} />
          ))}
        </>
      )}
    </Screen>
  );
}
