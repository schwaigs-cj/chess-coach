import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Chess, DEFAULT_POSITION } from 'chess.js';
import { Button } from '../../components/Button';
import { Chessboard } from '../../components/Chessboard';
import { CoachNote } from '../../components/CoachNote';
import { EvalBar, EvalGraph } from '../../components/EvalGraph';
import { explainMove, MOTIF_LABEL } from '../../lib/analysis/explain';
import {
  countLabels,
  explainLabel,
  LABEL_INFO,
  LABEL_ORDER,
  labelMoves,
  LOUD_LABELS,
} from '../../lib/analysis/labels';
import { winPercent } from '../../lib/analysis/math';
import { analyseNow, analysisAvailable, useAnalysisQueue } from '../../lib/analysis/queue';
import type { GameAnalysis } from '../../lib/analysis/types';
import { getGame } from '../../lib/gameStore';
import { SOURCE_NAME, type ImportedGame } from '../../lib/import';
import { logActivity } from '../../lib/train/log';
import { theme } from '../../lib/theme';

const OUTCOME = { win: 'You won', loss: 'You lost', draw: 'Draw' } as const;

/** Step through an imported game move by move, with the engine's verdict on each. */
export default function GameReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useWindowDimensions();
  const boardSize = Math.floor(Math.max(240, Math.min(width - 50, height - 330, 600)) / 8) * 8;
  const panelWidth = boardSize + 22;

  const [game, setGame] = useState<ImportedGame | null | undefined>(undefined);
  const [analysis, setAnalysis] = useState<GameAnalysis | null>(null);
  const [failed, setFailed] = useState(false);
  const queue = useAnalysisQueue();
  const progress = queue.running[id];

  useEffect(() => {
    let live = true;
    setAnalysis(null);
    setFailed(false);
    getGame(id).then((g) => {
      if (!live) return;
      setGame(g ?? null);
      if (g)
        analyseNow(g.id).then((a) => {
          if (!live) return;
          setAnalysis(a);
          setFailed(a === null && analysisAvailable);
        });
    });
    return () => {
      live = false;
    };
  }, [id]);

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

  // `ply` is how many moves have been played on the board: 0 is the start.
  const [ply, setPly] = useState(0);
  const [showBest, setShowBest] = useState(false);
  const go = (to: number) => {
    setShowBest(false);
    setPly(Math.max(0, Math.min(moves.length, to)));
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const step = (change: (p: number) => number) => {
        setShowBest(false);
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
  }, [moves.length]);

  // Stepping all the way to the end of an analysed game counts as a review.
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current || !analysis || moves.length === 0 || ply < moves.length) return;
    logged.current = true;
    logActivity('game-reviewed');
  }, [ply, analysis, moves.length]);

  if (game === undefined) return <View style={styles.screen} />;
  if (game === null) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>This game isn’t on this device. Sync your account to import it.</Text>
      </View>
    );
  }

  const current = ply > 0 ? moves[ply - 1] : undefined;
  const verdict = ply > 0 ? analysis?.moves[ply - 1] : undefined;
  const canShowBest = verdict?.bestUci !== undefined && verdict.bestUci !== verdict.uci;
  const viewingBest = showBest && canShowBest;

  const fen = viewingBest ? verdict.fenBefore : (current?.after ?? moves[0]?.before ?? DEFAULT_POSITION);
  const hints = viewingBest
    ? [{ from: verdict.bestUci!.slice(0, 2), to: verdict.bestUci!.slice(2, 4), tone: 'green' as const }]
    : undefined;
  const whiteWin = analysis ? winPercent(analysis.evals[viewingBest ? ply - 1 : ply]) : 50;

  const opponentColor = game.userColor === 'w' ? 'b' : 'w';
  const summary = analysis
    ? { mine: countLabels(analysis, labels, game.userColor), theirs: countLabels(analysis, labels, opponentColor) }
    : null;
  const label = verdict ? labels[verdict.ply] : undefined;
  const info = label ? LABEL_INFO[label] : undefined;
  const badge =
    current && info && !viewingBest ? { square: current.to, text: info.symbol, color: info.color } : undefined;
  const nextSlip = analysis?.moves.find(
    (m) => m.ply >= ply && m.color === game.userColor && (m.cls === 'mistake' || m.cls === 'blunder'),
  );

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Stack.Screen options={{ title: `vs ${game.opponent}` }} />
      <Text style={styles.side}>
        {game.opponent}
        {game.opponentRating ? ` (${game.opponentRating})` : ''}
        {analysis ? ` · ${analysis.accuracy[game.userColor === 'w' ? 'b' : 'w'].toFixed(1)}% accuracy` : ''}
      </Text>
      <View style={styles.boardRow}>
        <EvalBar win={whiteWin} height={boardSize} flipped={game.userColor === 'b'} />
        <Chessboard
          fen={fen}
          size={boardSize}
          orientation={game.userColor}
          lastMove={viewingBest ? undefined : current}
          hints={hints}
          badge={badge}
        />
      </View>
      <Text style={styles.side}>
        You{game.userRating ? ` (${game.userRating})` : ''} · {OUTCOME[game.result]}
        {analysis ? ` · ${analysis.accuracy[game.userColor].toFixed(1)}% accuracy` : ''}
      </Text>

      <View style={[styles.panel, { width: panelWidth }]}>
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
          <Text style={styles.body}>Engine analysis is available in the web app for now.</Text>
        ) : failed ? (
          <Text style={styles.body}>This game couldn’t be analysed.</Text>
        ) : (
          <Text style={styles.body} testID="analysing">
            Analysing with Stockfish… {progress !== undefined ? `${Math.round(progress * 100)}%` : ''}
          </Text>
        )}

        <View style={styles.nav}>
          {(
            [
              ['⏮', 0, 'First move'],
              ['◀', ply - 1, 'Previous move'],
              ['▶', ply + 1, 'Next move'],
              ['⏭', moves.length, 'Last move'],
            ] as const
          ).map(([label, target, name]) => (
            <Pressable key={name} onPress={() => go(target)} style={styles.navButton} accessibilityLabel={name}>
              <Text style={styles.navText}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {verdict && info && label && (
          <View style={[styles.verdict, { borderLeftColor: info.color }]} testID="verdict">
            <Text style={[styles.verdictTitle, { color: info.color }]}>
              {Math.floor(verdict.ply / 2) + 1}
              {verdict.color === 'w' ? '.' : '…'} {verdict.san} · {info.name}
              {verdict.motif ? ` · ${MOTIF_LABEL[verdict.motif]}` : ''}
            </Text>
            <Text style={styles.verdictBody}>{explainLabel(label, verdict) ?? explainMove(verdict)}</Text>
            {(verdict.cls === 'mistake' || verdict.cls === 'blunder') && verdict.color === game.userColor && (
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
            {canShowBest && (
              <Pressable onPress={() => setShowBest((s) => !s)} accessibilityRole="button">
                <Text style={styles.link}>
                  {viewingBest ? 'Back to the move played' : `Show ${verdict.bestSan ?? 'the better move'} on the board`}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        {nextSlip && (
          <Button
            title="Jump to your next mistake"
            variant="secondary"
            onPress={() => go(nextSlip.ply + 1 === ply ? ply : nextSlip.ply + 1)}
          />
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
          {game.opening ?? 'Unknown opening'} · {game.timeClass} · {new Date(game.playedAt).toLocaleDateString()}
        </Text>
        <Button
          title={`Open on ${SOURCE_NAME[game.source]}`}
          variant="secondary"
          onPress={() => Linking.openURL(game.url)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 12, gap: 8 },
  boardRow: { flexDirection: 'row', gap: 8 },
  side: { color: theme.textDim, fontSize: 14, fontWeight: '600' },
  body: { color: theme.textDim, fontSize: 14, lineHeight: 20 },
  panel: { gap: 12, marginTop: 4 },
  summary: { backgroundColor: theme.panel, borderRadius: 8, padding: 10, gap: 4 },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryHead: { color: theme.textDim, fontSize: 12, fontWeight: '700' },
  summaryName: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryLabel: { fontSize: 14, fontWeight: '700' },
  summaryCount: { width: 72, textAlign: 'center', color: theme.text, fontSize: 14, fontWeight: '700' },
  zero: { color: theme.textMuted, fontWeight: '400' },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: '#ffffff', fontSize: 10, fontWeight: '900' },
  nav: { flexDirection: 'row', gap: 8 },
  navButton: { flex: 1, height: 44, borderRadius: 10, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  navText: { color: theme.text, fontSize: 18 },
  verdict: { backgroundColor: theme.panel, borderRadius: 8, borderLeftWidth: 4, padding: 12, gap: 6 },
  verdictTitle: { fontSize: 15, fontWeight: '800' },
  verdictBody: { color: theme.text, fontSize: 15, lineHeight: 21 },
  link: { color: theme.accent, fontSize: 14, fontWeight: '700' },
  moves: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  move: { color: theme.textDim, fontSize: 15, paddingVertical: 3, paddingHorizontal: 5, borderRadius: 5 },
  moveCurrent: { color: theme.text, backgroundColor: theme.surfaceHigh, fontWeight: '700' },
});
