import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { PositionRow } from '../../components/PositionRow';
import { Screen, Section } from '../../components/Screen';
import { useCoachData } from '../../lib/coach/useCoachData';
import { ENDGAMES } from '../../lib/endgames';
import { endgameScene, type Scene } from '../../lib/scenes/scenes';
import { TECHNIQUES } from '../../lib/techniques/techniques';
import { loadDeck, type Deck } from '../../lib/train/srs';
import { theme } from '../../lib/theme';

/** Each lesson's starting position, made once so the pictures aren't redrawn. */
const DRILL_SCENES = new Map(ENDGAMES.map((e) => [e.id, endgameScene(e)]));
const LESSON_SCENES = new Map(TECHNIQUES.map((t): [string, Scene] => [t.id, { fen: t.startFen, orientation: 'w', focus: [], all: true }]));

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
    <Screen gap="sm">
      <Section title="Watch how it’s done" note="The coach plays each basic mate, from any position, and shows the box the king is trapped in." />
      {TECHNIQUES.map((t) => (
        <PositionRow
          key={t.id}
          scene={LESSON_SCENES.get(t.id)!}
          title={t.title}
          detail={t.idea}
          onPress={() => router.push(`/train/technique/${t.id}`)}
          testID="technique-row"
        />
      ))}
      <Section title="Play it yourself" note="You against the engine at full strength, until you can do it without thinking." />
      {ENDGAMES.map((endgame) => {
        const card = deck[`e:${endgame.id}`];
        const goal = endgame.goal === 'win' ? 'Win it' : 'Hold the draw';
        return (
          <PositionRow
            key={endgame.id}
            scene={DRILL_SCENES.get(endgame.id)!}
            tone={theme.room.endgames}
            title={endgame.title}
            detail={!card && endgame.from > rating ? `${goal}, for ${endgame.from} and up` : goal}
            state={!card ? undefined : card.due <= now ? { text: 'Due for review', color: theme.lesson } : { text: 'Done', color: theme.accent }}
            onPress={() => router.push(`/train/endgame/${endgame.id}`)}
            testID="endgame-row"
          />
        );
      })}
    </Screen>
  );
}
