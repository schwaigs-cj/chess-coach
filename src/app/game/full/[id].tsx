import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Button, IconButton } from '../../../components/Button';
import { Chessboard } from '../../../components/Chessboard';
import { Chip } from '../../../components/Chip';
import { CoachNote } from '../../../components/CoachNote';
import { EvalBar, EvalGraph } from '../../../components/EvalGraph';
import { PuzzleBoard } from '../../../components/PuzzleBoard';
import { ReviewCoach } from '../../../components/ReviewCoach';
import { BoardScreen, Empty } from '../../../components/Screen';
import { Txt } from '../../../components/Txt';
import { MOTIF_LABEL, whyBetter } from '../../../lib/analysis/explain';
import { makeJudge } from '../../../lib/analysis/judge';
import {
  countLabels,
  LABEL_INFO,
  LABEL_ORDER,
  labelMoves,
  LOUD_LABELS,
} from '../../../lib/analysis/labels';
import { winPercent } from '../../../lib/analysis/math';
import { parseUci } from '../../../lib/analysis/tactics';
import { analysisAvailable } from '../../../lib/analysis/queue';
import {
  betterMoveLine,
  canRetry,
  coachLine,
  gameMoveAgain,
  introLine,
  keyMoments,
  stepKeyMoment,
  toSpeech,
  type CoachLine,
} from '../../../lib/coach/script';
import { BETTER_LENGTH, betterStepLine, engineLine, stepLine, type LineStep } from '../../../lib/coach/line';
import {
  evaluationWin,
  finishedWin,
  playVariationMove,
  standing,
  startVariation,
  stepVariation,
  variationFen,
  variationTokens,
  type Variation,
} from '../../../lib/coach/explore';
import { logReviewed, useReviewGame } from '../../../lib/coach/useReviewGame';
import { useCoachVoice } from '../../../lib/coach/voice';
import { createEngine, type Engine } from '../../../lib/engine';
import { SOURCE_NAME } from '../../../lib/import';
import { logActivity } from '../../../lib/train/log';
import { radius, size, space, theme, type } from '../../../lib/theme';

const OUTCOME = { win: 'You won', loss: 'You lost', draw: 'Draw' } as const;

/** What the board shows for the current move. */
type Mode = 'game' | 'best' | 'consequence' | 'retry' | 'explore';

const pct = (n: number) => `${Math.round(n)}%`;
const say = (text: string, tone: CoachLine['tone'] = 'neutral'): CoachLine => ({ text, speech: toSpeech(text), tone });

/** Step through an imported game move by move, with the engine's verdict on each. */
export default function FullGame() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 2 * space.md - size.evalBar - space.sm, height - 330, 600)) / 8) * 8;
  const panelWidth = boardSize + size.evalBar + space.sm;

  const { game, analysis, failed, progress } = useReviewGame(id);

  const moves = useMemo(() => {
    if (!game) return [];
    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      return chess.history({ verbose: true });
    } catch {
      return [];
    }
  }, [game]);

  const labels = useMemo(() => (analysis ? labelMoves(analysis) : []), [analysis]);
  const keys = useMemo(() => (analysis ? keyMoments(analysis.moves, labels) : []), [analysis, labels]);

  // `ply` is how many moves have been played on the board: 0 is the start.
  const [ply, setPly] = useState(0);
  const [mode, setMode] = useState<Mode>('game');
  /** Outcome of the latest retry: null while trying, true when found first time. */
  const [retried, setRetried] = useState<boolean | null>(null);
  /** The engine's continuation from the move played or from the better move, and the step on the board. */
  const [line, setLine] = useState<{ ply: number; steps: LineStep[]; loading: boolean } | null>(null);
  const [lineStep, setLineStep] = useState(0);
  const lineRequest = useRef(0);
  /** The player's own line, tried from a position of the game ("play it out"). */
  const [variation, setVariation] = useState<Variation | null>(null);
  /** White's winning chances for positions reached while playing a line out, by FEN. */
  const [exploreWin, setExploreWin] = useState<Record<string, number>>({});
  const [thinking, setThinking] = useState(false);

  // Jumping to a key moment goes straight there: the board cuts to the
  // position just before the key move, holds it for a beat, then plays that
  // one move. The coach card shows the key moment's note from the start.
  const [arriving, setArriving] = useState(false);
  /** Bumped on each jump so the board redraws instead of sliding every piece across. */
  const [boardKey, setBoardKey] = useState(0);
  const arrival = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopArrival = () => {
    if (arrival.current) clearTimeout(arrival.current);
    arrival.current = null;
    setArriving(false);
  };
  useEffect(() => () => {
    if (arrival.current) clearTimeout(arrival.current);
  }, []);

  const reset = () => {
    setMode('game');
    setRetried(null);
    setLine(null);
    setVariation(null);
  };
  const go = (to: number) => {
    stopArrival();
    reset();
    setPly(Math.max(0, Math.min(moves.length, to)));
  };
  const jumpTo = (to: number) => {
    stopArrival();
    reset();
    const target = Math.max(1, Math.min(moves.length, to));
    setBoardKey((k) => k + 1);
    setPly(target);
    setArriving(true);
    arrival.current = setTimeout(() => {
      arrival.current = null;
      setArriving(false);
    }, 450);
  };
  const switchMode = (next: Mode) => {
    setRetried(null);
    setMode((m) => (m === next ? 'game' : next));
  };

  const voice = useCoachVoice();

  // The retry board's engine starts on the first retry, not with the screen.
  const engine = useRef<Engine | null>(null);
  useEffect(() => () => engine.current?.dispose(), []);

  const exploringNow = mode === 'explore' && variation !== null;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (exploringNow) {
        const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -Infinity, ArrowDown: Infinity }[e.key];
        if (by === undefined) return;
        e.preventDefault();
        setVariation((v) => (v ? stepVariation(v, Math.max(-v.moves.length, Math.min(v.moves.length, by))) : v));
        return;
      }
      const step = (change: (p: number) => number) => {
        if (arrival.current) clearTimeout(arrival.current);
        arrival.current = null;
        setArriving(false);
        setMode('game');
        setRetried(null);
        setLine(null);
        setVariation(null);
        setPly((p) => Math.max(0, Math.min(moves.length, change(p))));
      };
      if (e.key === 'ArrowLeft') step((p) => p - 1);
      else if (e.key === 'ArrowRight') step((p) => p + 1);
      else if (e.key === 'ArrowUp') step(() => 0);
      else if (e.key === 'ArrowDown') step(() => moves.length);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moves.length, exploringNow]);

  // Stepping all the way to the end of an analysed game counts as a review.
  useEffect(() => {
    if (analysis && moves.length > 0 && ply >= moves.length) logReviewed(id);
  }, [ply, analysis, moves.length, id]);

  const verdictNow = ply > 0 ? analysis?.moves[ply - 1] : undefined;
  // Changes only when a line starts, so the coach speaks once, not on every move tried.
  const exploreStart = variation ? `${variation.root}:${variation.moves[0]?.san ?? ''}` : '';
  const exploreFen = variation ? variationFen(variation) : undefined;

  // Weigh up each position reached while playing a line out. Results are kept
  // by position, so stepping back and forth asks the engine only once.
  useEffect(() => {
    if (!exploreFen || exploreWin[exploreFen] !== undefined || finishedWin(exploreFen) !== null) return;
    (engine.current ??= createEngine())
      .evaluate(exploreFen, { depth: 12 })
      .then((e) => setExploreWin((w) => ({ ...w, [exploreFen]: evaluationWin(e) })))
      .catch(() => {});
  }, [exploreFen, exploreWin]);
  const coach = useMemo<CoachLine | null>(() => {
    if (!analysis || !game) return null;
    if (!verdictNow) return introLine(analysis.moves, labels, game.userColor);
    const label = labels[verdictNow.ply];
    const mine = verdictNow.color === game.userColor;
    if (mode === 'best' && verdictNow.bestSan) {
      const steps = line?.ply === verdictNow.ply ? line.steps : [];
      return steps[lineStep]
        ? betterStepLine(steps, lineStep, !line?.loading, verdictNow, game.userColor)
        : betterMoveLine(verdictNow, game.userColor);
    }
    if (mode === 'consequence' && verdictNow.punishSan) {
      const steps = line?.ply === verdictNow.ply ? line.steps : [];
      const step = steps[lineStep];
      if (!step) return say(`Here's what ${verdictNow.san} allows.`, 'warn');
      return stepLine(step, game.userColor, lineStep, line?.loading ? Infinity : steps.length, verdictNow.winAfter);
    }
    if (mode === 'explore' && exploreStart) {
      const [root, first] = exploreStart.split(':');
      const instead = analysis.moves[Number(root)];
      if (!first)
        return say('Your turn to explore. Move the pieces for either side, or tap Engine move to see the best reply.');
      return say(
        instead && instead.san !== first
          ? `Let's see what happens after ${first} instead of ${instead.san}. Keep moving the pieces for either side, or tap Engine move.`
          : `Let's play out ${first}. Keep moving the pieces for either side, or tap Engine move.`,
      );
    }
    if (mode === 'retry') {
      if (retried === null) return say(`You played ${verdictNow.san} here. Find a better move. Take your time.`);
      return retried
        ? say(
            `Well found! The engine's pick is ${verdictNow.bestSan ?? 'the same'}. ${whyBetter(verdictNow) ?? ''} That keeps your winning chances near ${pct(
              verdictNow.winBefore,
            )}.`.replace(/ {2,}/g, ' '),
            'praise',
          )
        : say(
            `${verdictNow.bestSan ?? 'The engine move'} was the move to find. ${whyBetter(verdictNow) ?? ''} It keeps your winning chances near ${pct(
              verdictNow.winBefore,
            )}. Retry it once more to lock it in.`.replace(/ {2,}/g, ' '),
            'neutral',
          );
    }
    return coachLine(verdictNow, label, game.userColor);
  }, [analysis, game, verdictNow, labels, mode, retried, line, lineStep, exploreStart]);

  // Speak the line for whatever is on the board. A short pause first, so
  // stepping quickly through moves doesn't start and cut off every line.
  const { say: speakLine } = voice;
  useEffect(() => {
    if (coach) speakLine(coach.speech);
  }, [coach, speakLine]);

  if (game === undefined) return <View />;
  if (game === null) {
    return (
      <Empty title="This game isn’t here" text="It isn’t on this device. Get your new games to bring it in.">
        <Button title="Go to your accounts" onPress={() => router.replace('/accounts')} />
      </Empty>
    );
  }

  const current = ply > 0 ? moves[ply - 1] : undefined;
  const verdict = verdictNow;
  const canShowBest = verdict?.bestUci !== undefined && verdict.bestUci !== verdict.uci;
  const viewingBest = mode === 'best' && canShowBest;
  // The punishing reply is the engine's best move in the position after the slip.
  const replyUci = verdict?.punishSan ? analysis?.evals[ply]?.best : undefined;
  const reply = replyUci && current ? new Chess(current.after).move(parseUci(replyUci)) : undefined;
  const canShowConsequence = !!reply && verdict?.color === game.userColor;
  const viewingConsequence = mode === 'consequence' && canShowConsequence;
  const viewingLine = viewingBest || viewingConsequence;
  const shownSteps = viewingLine && line?.ply === verdict?.ply ? line.steps : [];
  const shownStep = shownSteps[Math.min(lineStep, shownSteps.length - 1)];

  /** Plays an engine line on the board one step at a time, starting with a move that is already known. */
  function showLine(next: 'best' | 'consequence', forPly: number, from: string, firstUci: string, length?: number) {
    setRetried(null);
    setMode(next);
    setLineStep(0);
    // The first move is known already; the engine fills in the rest.
    const first: { ply: number; steps: LineStep[]; loading: boolean } = { ply: forPly, steps: [], loading: true };
    // Identifies this request, so a line opened and closed quickly can't fill in the next one.
    const request = ++lineRequest.current;
    const update = (steps: LineStep[], loading: boolean) => {
      if (lineRequest.current === request) setLine((l) => (l ? { ply: forPly, steps, loading } : l));
    };
    setLine(first);
    engineLine((engine.current ??= createEngine()), from, firstUci, length, (steps) => update(steps, true))
      .catch(() => engineLine({ bestMove: async () => null } as unknown as Engine, from, firstUci))
      .then((steps) => update(steps, false));
  }
  function explainConsequence() {
    if (!verdict || !current || !replyUci) return;
    if (viewingConsequence) return reset();
    showLine('consequence', verdict.ply, current.after, replyUci);
  }
  /** "See why Nf3 is better": the better move on the board, then the moves that follow it. */
  function explainBest() {
    if (!verdict?.bestUci) return;
    if (viewingBest) return reset();
    showLine('best', verdict.ply, verdict.fenBefore, verdict.bestUci, BETTER_LENGTH);
  }
  const retryable = canRetry(verdict, verdict ? labels[verdict.ply] : undefined, game.userColor);
  const retrying = mode === 'retry' && retryable;
  const exploring = mode === 'explore' && variation !== null;
  const exploreAt = exploring && variation.at > 0 ? variation.moves[variation.at - 1] : undefined;

  /** Leave the game and try a move of your own from the position on the board. */
  function explore(root: number, rootFen: string, uci: string) {
    const v = playVariationMove(startVariation(root, rootFen), uci);
    if (!v) return null;
    stopArrival();
    setLine(null);
    setRetried(null);
    setMode('explore');
    setVariation(v);
    return v;
  }

  /** The engine's best move for whichever side is to move in the line. */
  function engineMove(from = variation) {
    if (!from || thinking) return;
    const fenNow = variationFen(from);
    if (finishedWin(fenNow) !== null) return;
    setThinking(true);
    (engine.current ??= createEngine())
      .bestMove(fenNow, { depth: 12 })
      .then((best) => {
        if (!best) return;
        setVariation((v) => {
          if (!v || variationFen(v) !== fenNow) return v;
          return playVariationMove(v, best.from + best.to + (best.promotion ?? '')) ?? v;
        });
      })
      .catch(() => {})
      .finally(() => setThinking(false));
  }

  /** The better line up to the step on the board, as a variation the player can carry on from. */
  function betterVariation() {
    if (!verdict?.bestUci) return null;
    const steps = shownSteps.slice(0, lineStep + 1);
    const ucis = steps.length ? steps.map((st) => st.from + st.to + (st.promotion ?? '')) : [verdict.bestUci];
    return ucis.reduce<Variation | null>((v, uci) => v && playVariationMove(v, uci), startVariation(verdict.ply, verdict.fenBefore));
  }

  /** Leave the better line at the step on the board and try your own moves from there. */
  function playOutBest(uci?: string) {
    const from = betterVariation();
    const v = from && uci ? playVariationMove(from, uci) : from;
    if (!v) return;
    stopArrival();
    setLine(null);
    setRetried(null);
    setMode('explore');
    setVariation(v);
  }

  /** A move made on the board: follow the game if it's the move played, otherwise start a line. */
  function onBoardMove(m: { from: string; to: string; promotion?: string }) {
    const uci = m.from + m.to + (m.promotion ?? '');
    if (exploring) {
      setVariation((v) => (v ? (playVariationMove(v, uci) ?? v) : v));
      return;
    }
    if (viewingBest) return playOutBest(uci);
    const root = ply;
    const next = moves[root];
    if (next && next.from === m.from && next.to === m.to) return go(root + 1);
    explore(root, current?.after ?? moves[0]?.before ?? DEFAULT_POSITION, uci);
  }

  const fen = exploring
    ? variationFen(variation)
    : viewingBest
    ? (shownStep?.fenAfter ?? verdict.fenBefore)
    : viewingConsequence
      ? (shownStep?.fenAfter ?? current!.after)
      : arriving && current
        ? current.before
        : (current?.after ?? moves[0]?.before ?? DEFAULT_POSITION);
  const hints = exploring
    ? undefined
    : viewingBest
    ? [
        shownStep
          ? { from: shownStep.from, to: shownStep.to, tone: shownStep.color === verdict.color ? ('green' as const) : ('alt' as const) }
          : { from: verdict.bestUci!.slice(0, 2), to: verdict.bestUci!.slice(2, 4), tone: 'green' as const },
      ]
    : viewingConsequence && shownStep
      ? [{ from: shownStep.from, to: shownStep.to, tone: shownStep.color === game.userColor ? ('blue' as const) : ('alt' as const) }]
      : undefined;
  const gameWin = analysis ? winPercent(analysis.evals[exploring ? variation.root : viewingBest ? ply - 1 : ply]) : 50;
  const knownWin = (f: string) => finishedWin(f) ?? exploreWin[f];
  const exploredWin = exploring ? knownWin(variationFen(variation)) : undefined;
  // While the engine weighs up a new position, the bar holds the last value it knows along the line.
  const heldWin = exploring
    ? (variation.moves
        .slice(0, variation.at)
        .map((m) => knownWin(m.fenBefore))
        .findLast((w) => w !== undefined) ?? gameWin)
    : gameWin;
  const whiteWin = exploring ? (exploredWin ?? heldWin) : gameWin;
  // Pieces can be moved, for either side, whenever the board shows a position of the game or of a line.
  const canExplore = !!analysis && !arriving && (mode === 'game' || viewingBest || exploring);
  const sideToMove = new Chess(fen).turn();

  const opponentColor = game.userColor === 'w' ? 'b' : 'w';
  const summary = analysis
    ? { mine: countLabels(analysis, labels, game.userColor), theirs: countLabels(analysis, labels, opponentColor) }
    : null;
  const label = verdict ? labels[verdict.ply] : undefined;
  const info = label ? LABEL_INFO[label] : undefined;
  const badge =
    current && info && mode === 'game' && !arriving ? { square: current.to, text: info.symbol, color: info.color } : undefined;
  const nextKey = stepKeyMoment(keys, ply, 1);
  const previousKey = stepKeyMoment(keys, ply, -1);

  return (
    <BoardScreen>
      <Stack.Screen options={{ title: 'Full game' }} />
      <Player
        width={panelWidth}
        name={game.opponent}
        rating={game.opponentRating}
        accuracy={analysis?.accuracy[opponentColor]}
      />
      {retrying && verdict ? (
        <PuzzleBoard
          key={`retry-${verdict.ply}`}
          fen={verdict.fenBefore}
          solution={[verdict.bestUci!]}
          explainTry={(uci) => (uci.slice(0, 4) === verdict.uci.slice(0, 4) ? gameMoveAgain(verdict) : undefined)}
          lastMove={ply > 1 ? moves[ply - 2] : undefined}
          prompt="Find a better move."
          judge={(fenAfter) => makeJudge((engine.current ??= createEngine()), verdict)(fenAfter)}
          onDone={(clean) => {
            setRetried(clean);
            logActivity('own-mistake');
          }}
          reservedHeight={330}
        />
      ) : (
        <View style={styles.boardRow}>
          <EvalBar win={whiteWin} height={boardSize} flipped={game.userColor === 'b'} />
          <Chessboard
            key={boardKey}
            fen={fen}
            size={boardSize}
            orientation={game.userColor}
            playerColor={canExplore ? sideToMove : undefined}
            onMove={onBoardMove}
            lastMove={
              exploring
                ? (exploreAt ?? (variation.root > 0 ? moves[variation.root - 1] : undefined))
                : viewingBest || arriving
                ? arriving && ply > 1
                  ? moves[ply - 2]
                  : shownStep
                : viewingConsequence
                  ? (shownStep ?? current)
                  : current
            }
            hints={hints}
            badge={badge}
          />
        </View>
      )}
      <Player width={panelWidth} name="You" rating={game.userRating} accuracy={analysis?.accuracy[game.userColor]} />

      <View style={[styles.panel, { width: panelWidth }]}>
        {coach && (
          <ReviewCoach
            title={
              exploring
                ? 'Playing it out'
                : verdict && info && label
                ? `${info.name}: ${Math.floor(verdict.ply / 2) + 1}${verdict.color === 'w' ? '.' : '…'} ${verdict.san}${
                    verdict.motif ? ` (${MOTIF_LABEL[verdict.motif].toLowerCase()})` : ''
                  }`
                : 'Coach'
            }
            color={exploring ? theme.accent : (info?.color ?? theme.accent)}
            text={coach.text}
            voice={voice}
          >
            {viewingLine && (
              <View style={styles.stepper} testID="line-stepper">
                <View style={styles.step}>
                <IconButton filled icon="back" label="Previous step" onPress={() => setLineStep((i) => Math.max(0, i - 1))} disabled={lineStep === 0} testID="line-back" />
              </View>
                <Text style={styles.stepCount}>
                  {shownSteps.length ? `${lineStep + 1} / ${shownSteps.length}` : line?.loading ? 'Working it out…' : ''}
                </Text>
                <View style={styles.step}>
                <IconButton filled icon="chevron" label="Next step" onPress={() => setLineStep((i) => Math.min(shownSteps.length - 1, i + 1))} disabled={lineStep >= shownSteps.length - 1} testID="line-forward" />
              </View>
                <Chip title="Got it" on onPress={reset} testID="got-it" />
              </View>
            )}
            {viewingBest && (
              <View style={styles.actions}>
                <Chip title="Try your own moves from here" onPress={() => playOutBest()} testID="play-out" />
              </View>
            )}
            {exploring && (
              <View style={styles.explore} testID="explore">
                <View style={styles.moves} testID="explore-line">
                  {variation.at === 0 && <Text style={styles.move}>Back at the game position.</Text>}
                  {variationTokens(variation).map((t) => (
                    <Pressable key={t.at} onPress={() => setVariation((v) => (v ? { ...v, at: t.at } : v))}>
                      <Text
                        style={[styles.move, t.at <= variation.at && styles.exploreMove, t.at === variation.at && styles.moveCurrent]}
                      >
                        {t.text}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.body} testID="explore-standing">
                  {standing(variationFen(variation), exploredWin ?? null, game.userColor)}
                </Text>
                <View style={styles.stepper}>
                  <View style={styles.step}>
                <IconButton filled icon="back" label="Take back a move" onPress={() => setVariation((v) => (v ? stepVariation(v, -1) : v))} disabled={variation.at === 0} testID="explore-back" />
              </View>
                  <View style={styles.step}>
                <IconButton filled icon="chevron" label="Forward a move" onPress={() => setVariation((v) => (v ? stepVariation(v, 1) : v))} disabled={variation.at >= variation.moves.length} testID="explore-forward" />
              </View>
                  <Chip
                    title={thinking ? 'Thinking…' : 'Engine move'}
                    onPress={() => engineMove()}
                    disabled={thinking || finishedWin(variationFen(variation)) !== null}
                    testID="engine-move"
                  />
                  <Chip title="Back to game" on onPress={reset} testID="back-to-game" />
                </View>
              </View>
            )}
            {verdict && !viewingLine && !exploring && (canShowBest || canShowConsequence || retryable) && (
              <View style={styles.actions}>
                {retryable && (
                  <Chip
                    title={retrying ? (retried === null ? 'Stop retrying' : 'Back to the game') : 'Retry this move'}
                    on={retrying}
                    onPress={() => switchMode('retry')}
                    testID="retry"
                  />
                )}
                {canShowConsequence && (
                  <Chip
                    title="What happens next"
                   
                    onPress={explainConsequence}
                    testID="consequence"
                  />
                )}
                {canShowBest && (
                  <Chip
                    title={verdict.bestSan ? `See why ${verdict.bestSan} is better` : 'See the better move'}
                   
                    onPress={explainBest}
                    testID="show-best"
                  />
                )}
              </View>
            )}
            {verdict &&
              mode === 'game' &&
              (verdict.cls === 'mistake' || verdict.cls === 'blunder') &&
              verdict.color === game.userColor && (
                <CoachNote
                  key={verdict.ply}
                  kind="move"
                  payload={{
                    fen: verdict.fenBefore,
                    played: verdict.san,
                    best: verdict.bestSan,
                    punishedBy: verdict.punishSan,
                    label: verdict.motif,
                    winningChancesLost: Math.round(verdict.loss),
                  }}
                />
              )}
          </ReviewCoach>
        )}

        {keys.length > 0 && (
          <View style={styles.nav}>
            <View style={styles.cell}>
              <Button
                variant="secondary"
                title="Previous mistake"
                onPress={() => previousKey !== undefined && jumpTo(previousKey)}
                disabled={previousKey === undefined}
                testID="previous-key"
              />
            </View>
            <View style={styles.cell}>
              <Button
                title="Next mistake"
                onPress={() => nextKey !== undefined && jumpTo(nextKey)}
                disabled={nextKey === undefined}
                testID="next-key"
              />
            </View>
          </View>
        )}

        <View style={styles.nav}>
          {(
            [
              ['first', 0, 'First move'],
              ['back', ply - 1, 'Previous move'],
              ['chevron', ply + 1, 'Next move'],
              ['last', moves.length, 'Last move'],
            ] as const
          ).map(([icon, target, name]) => (
            <IconButton key={name} filled icon={icon} label={name} onPress={() => go(target)} />
          ))}
        </View>

        {analysis ? (
          <>
            <EvalGraph analysis={analysis} ply={ply} userColor={game.userColor} width={panelWidth} onSelect={go} />
            {summary && (
              <View style={styles.summary} testID="tally">
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryName, styles.summaryHead]} />
                  <Text style={[styles.summaryCount, styles.summaryHead]}>You</Text>
                  <Text style={[styles.summaryCount, styles.summaryHead]} numberOfLines={1}>
                    {game.opponent}
                  </Text>
                </View>
                {LABEL_ORDER.map((l) => (
                  <View key={l} style={styles.summaryRow}>
                    <View style={styles.summaryName}>
                      <View style={[styles.dot, { backgroundColor: LABEL_INFO[l].color }]}>
                        <Text style={styles.dotText}>{LABEL_INFO[l].symbol}</Text>
                      </View>
                      <Text style={[styles.summaryLabel, { color: LABEL_INFO[l].color }]}>{LABEL_INFO[l].name}</Text>
                    </View>
                    <Text style={[styles.summaryCount, summary.mine[l] === 0 && styles.zero]}>{summary.mine[l]}</Text>
                    <Text style={[styles.summaryCount, summary.theirs[l] === 0 && styles.zero]}>
                      {summary.theirs[l]}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        ) : !analysisAvailable ? (
          <Text style={styles.body}>Engine analysis isn’t available on this device.</Text>
        ) : failed ? (
          <Text style={styles.body}>This game couldn’t be analysed.</Text>
        ) : (
          <Text style={styles.body} testID="analysing">
            Analysing with Stockfish… {progress !== undefined ? `${Math.round(progress * 100)}%` : ''}
          </Text>
        )}

        {moves.length === 0 ? (
          <Text style={styles.body}>This game’s moves couldn’t be read.</Text>
        ) : (
          <View style={styles.moves}>
            {moves.map((move, i) => {
              const l = labels[i];
              const flagged = l !== undefined && LOUD_LABELS.has(l);
              return (
                <Pressable key={i} onPress={() => go(i + 1)} testID={i + 1 === ply ? 'current-move' : undefined}>
                  <Text
                    style={[
                      styles.move,
                      flagged && { color: LABEL_INFO[l].color, fontWeight: '700' },
                      i + 1 === ply && styles.moveCurrent,
                    ]}
                  >
                    {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                    {move.san}
                    {flagged && l !== 'miss' ? LABEL_INFO[l].symbol : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <Text style={styles.body}>
          {OUTCOME[game.result]} on {new Date(game.playedAt).toLocaleDateString()}, {game.timeClass}. {game.opening ?? 'Unknown opening'}.
        </Text>
        <Button
          title={`Open on ${SOURCE_NAME[game.source]}`}
          variant="secondary"
          onPress={() => Linking.openURL(game.url)}
        />
      </View>
    </BoardScreen>
  );
}

/** A player's name above or below the board, with how well they played. */
function Player({ width, name, rating, accuracy }: { width: number; name: string; rating?: number; accuracy?: number }) {
  return (
    <View style={[styles.player, { width }]}>
      <Txt variant="label" numberOfLines={1} style={styles.fill}>
        {name}
        {rating ? ` (${rating})` : ''}
      </Txt>
      {accuracy !== undefined && (
        <Txt variant="small" color={theme.textDim}>
          {accuracy.toFixed(0)}% accuracy
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  boardRow: { flexDirection: 'row', gap: space.sm },
  player: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  fill: { flex: 1 },
  body: { ...type.body, color: theme.textDim },
  panel: { gap: space.md, marginTop: space.xs },
  summary: { backgroundColor: theme.panel, borderRadius: radius.lg, padding: space.lg, gap: space.xs },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryHead: { ...type.small, color: theme.textDim, fontWeight: '700' },
  summaryName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  summaryLabel: { ...type.small, fontWeight: '700' },
  summaryCount: { ...type.small, width: '20%', textAlign: 'center', color: theme.text, fontWeight: '700' },
  zero: { color: theme.textMuted, fontWeight: '400' },
  dot: { width: size.badge, height: size.badge, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dotText: { ...type.badge, color: theme.onBadge },
  nav: { flexDirection: 'row', gap: space.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { flexDirection: 'row', width: size.tap },
  stepCount: { ...type.small, flex: 1, textAlign: 'center', color: theme.textDim, fontWeight: '700' },
  explore: { gap: space.sm },
  exploreMove: { color: theme.text },
  moves: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  move: { ...type.body, color: theme.textDim, paddingHorizontal: space.xs, borderRadius: radius.sm },
  moveCurrent: { color: theme.text, backgroundColor: theme.surfaceHigh, fontWeight: '700' },
});
