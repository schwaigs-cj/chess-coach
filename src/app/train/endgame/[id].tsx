import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { Color } from 'chess.js';
import { Button } from '../../../components/Button';
import { GameVsBot } from '../../../components/GameVsBot';
import { BoardScreen, Column, Empty } from '../../../components/Screen';
import { TextLink } from '../../../components/TextLink';
import { Txt } from '../../../components/Txt';
import { ENDGAMES, type Endgame } from '../../../lib/endgames';
import { fromFen } from '../../../lib/techniques/boxMate';
import { techniqueForEndgame } from '../../../lib/techniques/techniques';
import type { GameResult } from '../../../lib/placement';
import { logActivity } from '../../../lib/train/log';
import { recordReview } from '../../../lib/train/srs';
import { space, theme } from '../../../lib/theme';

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
      <Empty title="No such drill" text="It may have been renamed or removed.">
        <Button title="See all endgames" onPress={() => router.replace('/train/endgames')} />
      </Empty>
    );
  }

  const technique = techniqueForEndgame(endgame.id);
  // "Show me from here" works while the position is still a plain box mate.
  const here = fen && fen !== endgame.fen && fromFen(fen) ? fen : null;
  const showMe = (from?: string | null) =>
    technique && router.push({ pathname: '/train/technique/[id]', params: { id: technique.id, ...(from ? { fen: from } : {}) } });

  const passed = result !== null && (result === 'win' || (endgame.goal === 'draw' && result === 'draw'));

  return (
    <BoardScreen>
      <Stack.Screen options={{ title: endgame.title }} />
      <Column>
        <View>
          <Txt variant="coach">{endgame.goal === 'win' ? 'Win this one' : 'Hold the draw'}</Txt>
          <Txt color={theme.textDim}>{endgame.lesson}</Txt>
        </View>
        {technique && (
          <View style={styles.links}>
            <TextLink title="Show me how" onPress={() => showMe()} testID="show-me" />
            {here && result === null && <TextLink title="Show me from here" onPress={() => showMe(here)} testID="show-me-here" />}
          </View>
        )}
      </Column>
      <GameVsBot
        key={attempt}
        playerColor={endgame.fen.split(' ')[1] as Color}
        botElo={3190}
        botLabel="Engine at full strength"
        startFen={endgame.fen}
        onPosition={setFen}
        reservedHeight={460}
        onGameOver={(outcome) => {
          setResult(outcome.result);
          const ok = outcome.result === 'win' || (endgame.goal === 'draw' && outcome.result === 'draw');
          recordReview(`e:${endgame.id}`, ok);
          logActivity('endgame-drill');
        }}
      />
      {result !== null ? (
        <Column>
          <Txt variant="heading" color={passed ? theme.accent : theme.danger} testID="drill-result">
            {passed
              ? 'Done. It will come back for review in a few days.'
              : endgame.goal === 'win'
                ? 'That one slipped away. Read the idea again and have another go.'
                : 'The draw got away. Read the idea again and have another go.'}
          </Txt>
          {technique && !passed && <Button title="Show me how" onPress={() => showMe()} />}
          {next && passed && <NextButton next={next} primary />}
          <Button
            title="Try again"
            variant={passed || technique ? 'secondary' : 'primary'}
            onPress={() => {
              setResult(null);
              setFen(null);
              setAttempt(attempt + 1);
            }}
          />
          {next && !passed && <NextButton next={next} />}
          <Button title="Back to endgames" variant="quiet" onPress={() => router.back()} />
        </Column>
      ) : (
        next && (
          <Column>
            <NextButton next={next} />
          </Column>
        )
      )}
    </BoardScreen>
  );
}

/** Swap this drill for the next position in the list, so Back still returns to the list. */
function NextButton({ next, primary }: { next: Endgame; primary?: boolean }) {
  return (
    <Button
      title={primary ? 'Next endgame' : 'Skip to the next one'}
      variant={primary ? 'primary' : 'quiet'}
      onPress={() => router.replace(`/train/endgame/${next.id}`)}
    />
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', gap: space.xl },
});
