import { describe, expect, it } from 'vitest';
import type { AnalysedMove, GameAnalysis } from '../analysis/types';
import type { ImportedGame } from '../import/types';
import { BAND_SPLIT, weeklySplit, summarise } from './advice';
import { bandOf, fromAccount, levelOf } from './level';
import { buildProfile, openingFamily } from './profile';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function move(ply: number, patch: Partial<AnalysedMove> = {}): AnalysedMove {
  return {
    ply,
    color: ply % 2 === 0 ? 'w' : 'b',
    san: 'e4',
    uci: 'e2e4',
    fenBefore: START,
    winBefore: 50,
    winAfter: 50,
    loss: 0,
    cls: 'good',
    phase: 'middlegame',
    ...patch,
  };
}

function game(id: string, patch: Partial<ImportedGame> = {}): ImportedGame {
  return {
    id,
    source: 'chesscom',
    url: '',
    pgn: '',
    playedAt: Number(id.replace(/\D/g, '')) * 3_600_000,
    userColor: 'w',
    result: 'win',
    timeClass: 'rapid',
    opponent: 'x',
    opening: 'Italian Game: Giuoco Piano',
    ...patch,
  };
}

function analysis(gameId: string, moves: AnalysedMove[]): GameAnalysis {
  const counts = {
    w: { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
    b: { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 },
  };
  for (const m of moves) counts[m.color][m.cls]++;
  return {
    gameId,
    depth: 14,
    analysedAt: 0,
    evals: Array.from({ length: moves.length + 1 }, () => ({ cp: 0 })),
    moves,
    accuracy: { w: 80, b: 80 },
    counts,
    baseMs: 600_000,
  };
}

describe('level', () => {
  it('maps ratings to bands', () => {
    expect(bandOf(450)).toBe('under600');
    expect(bandOf(999)).toBe('600-1000');
    expect(bandOf(1400)).toBe('1400-1800');
    expect(bandOf(2100)).toBe('1800plus');
  });
  it('prefers a linked rapid rating, then placement', () => {
    const chesscom = { source: 'chesscom' as const, username: 'a', ratings: { blitz: 900, rapid: 1250 }, lastSyncedAt: 0, gameCount: 0 };
    expect(levelOf([chesscom], null)).toMatchObject({ rating: 1250, band: '1000-1400' });
    const lichess = { source: 'lichess' as const, username: 'a', ratings: { rapid: 1500 }, lastSyncedAt: 0, gameCount: 0 };
    expect(levelOf([lichess], null)?.rating).toBe(1250);
    expect(levelOf([], { seed: 900, estimate: 1010, games: [1, 2, 3] as never })).toMatchObject({ rating: 1010 });
    expect(levelOf([], null)).toBeNull();
  });
  it('uses the time class the player plays most, and skips placement when an account is linked', () => {
    const chesscom = { source: 'chesscom' as const, username: 'a', ratings: { blitz: 900, rapid: 1250 }, lastSyncedAt: 0, gameCount: 3 };
    const game = (timeClass: string, playedAt = 0, userRating?: number) =>
      ({ source: 'chesscom', timeClass, playedAt, userRating }) as never;
    const games = [game('blitz'), game('blitz'), game('rapid')];
    expect(levelOf([chesscom], null, games)).toMatchObject({ rating: 900, source: 'Chess.com blitz' });
    // An account wins over an unfinished or finished placement.
    const placement = { seed: 900, estimate: 1500, games: [1, 2, 3] as never };
    expect(levelOf([chesscom], placement, games)?.source).toBe('Chess.com blitz');
    expect(fromAccount(levelOf([chesscom], placement, games))).toBe(true);
    expect(fromAccount(levelOf([], placement))).toBe(false);
    // No current ratings: fall back to the rating in the latest imported game.
    const bare = { ...chesscom, ratings: {} };
    expect(levelOf([bare], null, [game('rapid', 1, 1100), game('rapid', 2, 1180)])).toMatchObject({
      rating: 1180,
      source: 'Chess.com games',
    });
  });
});

describe('profile', () => {
  it('names opening families', () => {
    expect(openingFamily('Sicilian Defense: Najdorf Variation')).toBe('Sicilian Defense');
    expect(openingFamily('Sicilian Defense Open 2...d6 3.d4')).toBe('Sicilian Defense');
    expect(openingFamily('Queens Gambit Declined')).toBe('Queens Gambit');
    expect(openingFamily(undefined)).toBe('Unknown opening');
  });

  it('ranks leaks by ground lost per game', () => {
    const games = [game('g1'), game('g2', { result: 'loss' }), game('g3')];
    const analyses = new Map([
      ['g1', analysis('g1', [move(0), move(1), move(2, { cls: 'blunder', loss: 40, motif: 'hung-piece' })])],
      ['g2', analysis('g2', [move(0, { cls: 'blunder', loss: 30, motif: 'hung-piece' }), move(2, { cls: 'mistake', loss: 12, motif: 'positional' })])],
      // A blunder with 5 seconds left is a clock problem, whatever the motif.
      ['g3', analysis('g3', [move(40, { cls: 'blunder', loss: 25, motif: 'tactic', clockMs: 5000, spentMs: 2000 })])],
    ]);
    const profile = buildProfile(games, analyses)!;
    expect(profile.games).toBe(3);
    expect(profile.leaks.map((l) => l.key)).toEqual(['hung-piece', 'time-trouble', 'positional']);
    expect(profile.leaks[0].count).toBe(2);
    expect(profile.leaks[0].lossPerGame).toBeCloseTo(70 / 3);
    expect(profile.leaks[0].examples[0]).toMatchObject({ gameId: 'g1', ply: 2 });
    expect(profile.blundersPerGame).toBe(1);
    expect(profile.hasClockData).toBe(true);
    expect(profile.openings[0]).toMatchObject({ name: 'Italian Game', games: 3 });
  });

  it('ignores the opponent\'s mistakes and unanalysed games', () => {
    const games = [game('g1'), game('g2')];
    const analyses = new Map([['g1', analysis('g1', [move(1, { cls: 'blunder', loss: 50, motif: 'hung-piece' })])]]);
    const profile = buildProfile(games, analyses)!;
    expect(profile.games).toBe(1);
    expect(profile.leaks).toHaveLength(0);
    expect(buildProfile(games, new Map())).toBeNull();
  });

  it('measures conversion', () => {
    const winning = [move(30, { winBefore: 95, winAfter: 95 })];
    const games = [game('g1'), game('g2', { result: 'draw' })];
    const analyses = new Map([['g1', analysis('g1', winning)], ['g2', analysis('g2', winning)]]);
    expect(buildProfile(games, analyses)!.conversion).toEqual({ chances: 2, converted: 1 });
  });
});

describe('advice', () => {
  it('keeps every split at 100', () => {
    for (const split of Object.values(BAND_SPLIT)) {
      expect(Object.values(split).reduce((a, b) => a + b, 0)).toBe(100);
    }
  });
  it('pulls the plan toward the biggest leak', () => {
    const games = [game('g1')];
    const analyses = new Map([['g1', analysis('g1', [move(0, { cls: 'blunder', loss: 40, motif: 'hung-piece' })])]]);
    const profile = buildProfile(games, analyses)!;
    const split = weeklySplit('1400-1800', profile);
    expect(Object.values(split).reduce((a, b) => a + b, 0)).toBe(100);
    expect(split.tactics).toBeGreaterThan(weeklySplit('1400-1800', null).tactics);
    expect(summarise(profile, '1400-1800')).toContain('leaving pieces hanging');
  });
});

describe('study plan', () => {
  const none = { tactics: 0, play: 0, endgames: 0, openings: 0, strategy: 0 };
  it('gives a beginner a plan with no data at all', async () => {
    const { buildPlan } = await import('./plan');
    const plan = buildPlan({ level: null, profile: null, games: [], analyses: new Map(), deck: {}, done: none, weeklyMinutes: 210 });
    expect(plan.tasks.reduce((sum, t) => sum + t.target, 0)).toBeGreaterThan(200);
    expect(plan.tasks.find((t) => t.category === 'openings')).toBeUndefined();
    expect(plan.today).toHaveLength(3);
    expect(plan.todayMinutes).toBe(30);
  });
  it('points tactics at the biggest leak and skips finished categories', async () => {
    const { buildPlan } = await import('./plan');
    const games = [game('g1', { result: 'loss', opponent: 'rival' })];
    const analyses = new Map([['g1', analysis('g1', [move(0, { cls: 'blunder', loss: 40, motif: 'hung-piece' })])]]);
    const profile = buildProfile(games, analyses)!;
    const plan = buildPlan({
      level: { rating: 1500, band: '1400-1800', source: 'test' },
      profile,
      games,
      analyses,
      deck: {},
      done: { ...none, tactics: 999 },
      weeklyMinutes: 300,
    });
    const tactics = plan.tasks.find((t) => t.category === 'tactics')!;
    expect(tactics.href).toBe('/train/mistakes?leak=hung-piece');
    expect(plan.tasks.find((t) => t.category === 'strategy')!.href).toBe('/game/g1');
    expect(plan.today.map((t) => t.category)).not.toContain('tactics');
  });
});

describe('deep analysis refresh rules', () => {
  const day = 86_400_000;
  const saved = { text: 'note', games: 40, createdAt: new Date(1_000 * day).toISOString() };

  it('waits for enough analysed games before the first one', async () => {
    const { gamesUntilFirst, MIN_GAMES } = await import('./refresh');
    expect(gamesUntilFirst(3)).toBe(MIN_GAMES - 3);
    expect(gamesUntilFirst(MIN_GAMES)).toBe(0);
  });

  it('needs both a batch of new games and a week', async () => {
    const { refreshStatus } = await import('./refresh');
    expect(refreshStatus(saved, 50, 1_010 * day)).toMatchObject({ ready: false, gamesLeft: 15, daysLeft: 0 });
    expect(refreshStatus(saved, 65, 1_002 * day)).toMatchObject({ ready: false, gamesLeft: 0, daysLeft: 5 });
    expect(refreshStatus(saved, 65, 1_007 * day)).toMatchObject({ ready: true });
  });
});
