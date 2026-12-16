import { mean, moveAccuracy, winPercentFor } from '../analysis/math';
import type { AnalysedMove, GameAnalysis, Motif, Phase } from '../analysis/types';
import type { ImportedGame } from '../import/types';

// Turns a pile of analysed games into a picture of where the player loses
// ground. Everything is measured in the same currency: winning chances given
// away per game, so unlike things (hung pieces, time trouble) can be ranked
// against each other.

export type LeakKey = Motif | 'time-trouble' | 'rushed';

export type Example = { gameId: string; ply: number; loss: number };

export type Leak = {
  key: LeakKey;
  /** How many times it happened. */
  count: number;
  /** Winning chances (percentage points) lost to this per game played. */
  lossPerGame: number;
  /** Share of all the ground lost to mistakes and blunders, 0-1. */
  share: number;
  /** The costliest instances, worst first. */
  examples: Example[];
};

export type PhaseStat = { accuracy: number; lossPerGame: number; moves: number };

export type OpeningStat = {
  name: string;
  color: 'w' | 'b';
  games: number;
  /** Points scored, 0-100 (win 1, draw ½). */
  score: number;
  /** Average winning chances once the opening is over (move 10). */
  winAfterOpening: number;
};

export type Profile = {
  games: number;
  accuracy: number;
  blundersPerGame: number;
  mistakesPerGame: number;
  score: number;
  leaks: Leak[];
  phases: Record<Phase, PhaseStat>;
  /** Openings played at least three times, weakest first. */
  openings: OpeningStat[];
  conversion: { chances: number; converted: number };
  endgames: { games: number; score: number };
  tilt: { afterLoss: number; afterLossScore: number; otherScore: number } | null;
  hasClockData: boolean;
};

const SCORE = { win: 1, draw: 0.5, loss: 0 } as const;
const scoreOf = (games: ImportedGame[]) => (games.length ? mean(games.map((g) => SCORE[g.result])) * 100 : 0);

/** "Sicilian Defense: Najdorf Variation" and "Sicilian Defense Open 2...d6" both become "Sicilian Defense". */
export function openingFamily(name: string | undefined) {
  if (!name) return 'Unknown opening';
  const head = name.split(':')[0].trim();
  const words = head.split(/\s+/);
  const stop = words.findIndex((w, i) => i > 0 && /^(Defense|Defence|Opening|Game|Gambit|Attack|System)$/i.test(w));
  return (stop > 0 ? words.slice(0, stop + 1) : words.slice(0, 2)).join(' ');
}

function isBad(move: AnalysedMove) {
  return move.cls === 'mistake' || move.cls === 'blunder';
}

/** Clock-related label for a bad move, if the clock explains it. */
function clockLeak(move: AnalysedMove, baseMs: number | undefined): LeakKey | null {
  if (move.clockMs === undefined || !baseMs) return null;
  if (move.clockMs < Math.max(baseMs * 0.1, 20_000)) return 'time-trouble';
  if (move.spentMs !== undefined && move.spentMs < 3000 && move.clockMs > baseMs * 0.2 && move.ply >= 16)
    return 'rushed';
  return null;
}

export function buildProfile(games: ImportedGame[], analyses: Map<string, GameAnalysis>): Profile | null {
  const analysed = games.filter((g) => analyses.has(g.id));
  if (analysed.length === 0) return null;
  const n = analysed.length;

  const leakTotals = new Map<LeakKey, { count: number; loss: number; examples: Example[] }>();
  const bump = (key: LeakKey, example: Example) => {
    const entry = leakTotals.get(key) ?? { count: 0, loss: 0, examples: [] };
    entry.count++;
    entry.loss += example.loss;
    entry.examples.push(example);
    leakTotals.set(key, entry);
  };

  const phaseMoves: Record<Phase, number[]> = { opening: [], middlegame: [], endgame: [] };
  const phaseLoss: Record<Phase, number> = { opening: 0, middlegame: 0, endgame: 0 };
  const accuracies: number[] = [];
  let blunders = 0;
  let mistakes = 0;
  let chances = 0;
  let converted = 0;
  let hasClockData = false;
  const endgameGames: ImportedGame[] = [];
  const openingGroups = new Map<string, { games: ImportedGame[]; winAfter: number[] }>();

  for (const game of analysed) {
    const analysis = analyses.get(game.id)!;
    const mine = analysis.moves.filter((m) => m.color === game.userColor);
    accuracies.push(analysis.accuracy[game.userColor]);
    blunders += analysis.counts[game.userColor].blunder;
    mistakes += analysis.counts[game.userColor].mistake;

    let hadWinning = false;
    let reachedEndgame = false;
    for (const move of mine) {
      phaseMoves[move.phase].push(moveAccuracy(move.winBefore, move.winAfter));
      if (move.phase === 'endgame') reachedEndgame = true;
      if (move.ply >= 20 && move.winBefore >= 85) hadWinning = true;
      if (move.clockMs !== undefined) hasClockData = true;
      if (!isBad(move)) continue;
      phaseLoss[move.phase] += move.loss;
      const example = { gameId: game.id, ply: move.ply, loss: move.loss };
      // A bad move made with no time left is a clock problem first.
      bump(clockLeak(move, analysis.baseMs) ?? move.motif ?? 'positional', example);
    }
    if (hadWinning) {
      chances++;
      if (game.result === 'win') converted++;
    }
    if (reachedEndgame) endgameGames.push(game);

    const key = `${game.userColor}|${openingFamily(game.opening)}`;
    const group = openingGroups.get(key) ?? { games: [], winAfter: [] };
    group.games.push(game);
    const at = Math.min(20, analysis.evals.length - 1);
    group.winAfter.push(winPercentFor(game.userColor, analysis.evals[at]));
    openingGroups.set(key, group);
  }

  const totalLoss = [...leakTotals.values()].reduce((sum, e) => sum + e.loss, 0);
  const leaks: Leak[] = [...leakTotals.entries()]
    .map(([key, e]) => ({
      key,
      count: e.count,
      lossPerGame: e.loss / n,
      share: totalLoss > 0 ? e.loss / totalLoss : 0,
      examples: e.examples.sort((a, b) => b.loss - a.loss).slice(0, 40),
    }))
    .sort((a, b) => b.lossPerGame - a.lossPerGame);

  const phases = Object.fromEntries(
    (['opening', 'middlegame', 'endgame'] as const).map((phase) => [
      phase,
      { accuracy: mean(phaseMoves[phase]), lossPerGame: phaseLoss[phase] / n, moves: phaseMoves[phase].length },
    ]),
  ) as Record<Phase, PhaseStat>;

  const openings: OpeningStat[] = [...openingGroups.entries()]
    .filter(([key, g]) => g.games.length >= 3 && !key.endsWith('|Unknown opening'))
    .map(([key, g]) => ({
      name: key.split('|')[1],
      color: key[0] as 'w' | 'b',
      games: g.games.length,
      score: scoreOf(g.games),
      winAfterOpening: mean(g.winAfter),
    }))
    .sort((a, b) => a.winAfterOpening - b.winAfterOpening);

  // Tilt: how the next game goes when it starts within 20 minutes of a loss.
  const ordered = [...analysed].sort((a, b) => a.playedAt - b.playedAt);
  const afterLoss: ImportedGame[] = [];
  const others: ImportedGame[] = [];
  ordered.forEach((game, i) => {
    const previous = ordered[i - 1];
    const quickRematch = previous && previous.result === 'loss' && game.playedAt - previous.playedAt < 20 * 60_000;
    (quickRematch ? afterLoss : others).push(game);
  });

  return {
    games: n,
    accuracy: mean(accuracies),
    blundersPerGame: blunders / n,
    mistakesPerGame: mistakes / n,
    score: scoreOf(analysed),
    leaks,
    phases,
    openings,
    conversion: { chances, converted },
    endgames: { games: endgameGames.length, score: scoreOf(endgameGames) },
    tilt:
      afterLoss.length >= 5
        ? { afterLoss: afterLoss.length, afterLossScore: scoreOf(afterLoss), otherScore: scoreOf(others) }
        : null,
    hasClockData,
  };
}
