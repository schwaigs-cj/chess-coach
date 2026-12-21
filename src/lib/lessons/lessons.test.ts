import { Chess, type Color } from 'chess.js';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() } }));

import type { AnalysedMove, GameAnalysis, MoveClass, PositionEval } from '../analysis/types';
import type { ImportedGame } from '../import/types';
import { judgeAttempt } from './attempt';
import { buildLesson, collectLessons, describeMove, exchangeOf, exchangeText, groupByUnit, type Lesson } from './lesson';
import { nextStep, pointsOf, practiceQueue, stageOf, summarise } from './progress';

type Verdict = Partial<AnalysedMove> & { cls?: MoveClass; evalAfter?: Partial<PositionEval> };

/** A game and its analysis, with per-move overrides for the engine's verdict. */
function fixture(id: string, userColor: Color, sans: string[], verdicts: Record<number, Verdict> = {}) {
  const chess = new Chess();
  const evals: PositionEval[] = [{ cp: 0 }];
  const moves: AnalysedMove[] = sans.map((san, ply) => {
    const fenBefore = chess.fen();
    const m = chess.move(san);
    const uci = m.from + m.to + (m.promotion ?? '');
    const { evalAfter, ...rest } = verdicts[ply] ?? {};
    evals.push({ cp: 0, ...evalAfter });
    return { ply, color: m.color, san: m.san, uci, fenBefore, winBefore: 50, winAfter: 50, loss: 0, cls: 'best', phase: 'opening', bestUci: uci, ...rest };
  });
  // The engine's best move in each position is the next move's bestUci.
  moves.forEach((m, i) => {
    if (m.bestUci) evals[i].best = m.bestUci;
  });
  for (const [ply, v] of Object.entries(verdicts)) if (v.evalAfter?.best) evals[Number(ply) + 1].best = v.evalAfter.best;
  const game: ImportedGame = {
    id,
    source: 'lichess',
    url: '',
    pgn: '',
    playedAt: 0,
    userColor,
    result: 'loss',
    timeClass: 'rapid',
    opponent: 'rival',
  };
  const analysis = { gameId: id, depth: 12, analysedAt: 0, evals, moves } as unknown as GameAnalysis;
  return { game, analysis };
}

// 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7#: Black (you) walks into mate.
const scholars = () =>
  fixture('mate', 'b', ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], {
    5: { cls: 'blunder', winBefore: 45, winAfter: 0, loss: 45, motif: 'allowed-mate', bestUci: 'g7g6', bestSan: 'g6', evalAfter: { mate: 1, best: 'h5f7' } },
  });

// 1.e4 e5 2.Nf3 Qh4 3.d3?: White (you) misses the free queen.
const freeQueen = () =>
  fixture('queen', 'w', ['e4', 'e5', 'Nf3', 'Qh4', 'd3', 'Qxe4+'], {
    4: { cls: 'blunder', winBefore: 99, winAfter: 40, loss: 59, motif: 'missed-capture', bestUci: 'f3h4', bestSan: 'Nxh4' },
  });

// 1.e4 e5 2.Nf3 d6 3.Nxe5? dxe5: White (you) gives the knight away.
const hungKnight = () =>
  fixture('knight', 'w', ['e4', 'e5', 'Nf3', 'd6', 'Nxe5', 'dxe5'], {
    4: { cls: 'mistake', winBefore: 55, winAfter: 25, loss: 30, motif: 'hung-piece', bestUci: 'd2d4', bestSan: 'd4', evalAfter: { best: 'd6e5' } },
  });

// 1.e4 Nf6 2.e5 Nd5 3.Bc4 e6 4.Bxd5 exd5: White (you) trades bishop for knight, which the analysis flags.
const trade = () =>
  fixture('trade', 'w', ['e4', 'Nf6', 'e5', 'Nd5', 'Bc4', 'e6', 'Bxd5', 'exd5'], {
    6: { cls: 'mistake', winBefore: 60, winAfter: 45, loss: 15, motif: 'hung-piece', bestUci: 'd2d4', bestSan: 'd4', evalAfter: { best: 'e6d5' } },
  });

const lessonOf = ({ game, analysis }: ReturnType<typeof fixture>, ply: number) =>
  buildLesson(game, analysis, analysis.moves[ply])!;

describe('lesson text', () => {
  it('explains a move that allowed mate, and says the opponent found it', () => {
    const lesson = lessonOf(scholars(), 5);
    expect(lesson.unit).toBe('allowed-mate');
    expect(lesson.text.happened).toContain('forced checkmate in 1, starting with Qxf7#');
    expect(lesson.text.happened).toContain('Your opponent found it.');
    expect(lesson.text.happened).toContain('from 45% to 0%');
    expect(lesson.text.goal).not.toContain('g6');
    expect(lesson.moveNumber).toBe('3…');
  });

  it('names the free piece and why taking it works', () => {
    const lesson = lessonOf(freeQueen(), 4);
    expect(lesson.text.happened).toContain('queen on h4 was there to win with Nxh4');
    expect(lesson.text.why).toContain('Nxh4 wins their queen on h4 for free');
    expect(lesson.text.hints[1]).toBe('The move is with your knight on f3.');
  });

  it('names the hanging piece and confirms the fix removes the threat', () => {
    const lesson = lessonOf(hungKnight(), 4);
    expect(lesson.text.happened).toContain('It takes their pawn, but dxe5 takes your knight back: you come out about 2 pawns down.');
    expect(lesson.unit).toBe('hung-piece');
    expect(lesson.text.why).toContain('dxe5');
    expect(lesson.text.why).toContain('near 55%');
  });

  it('says so when the opponent missed the punishment', () => {
    const { game, analysis } = hungKnight();
    analysis.moves[5] = { ...analysis.moves[5], uci: 'b8c6', san: 'Nc6' };
    expect(buildLesson(game, analysis, analysis.moves[4])!.text.happened).toContain('played Nc6 instead, but the chance was there');
  });

  it('only teaches your own mistakes and blunders, from positions not already lost', () => {
    const { game, analysis } = hungKnight();
    expect(buildLesson(game, analysis, analysis.moves[5])).toBeNull(); // the opponent's move
    expect(buildLesson(game, analysis, { ...analysis.moves[4], cls: 'inaccuracy' })).toBeNull();
    expect(buildLesson(game, analysis, { ...analysis.moves[4], winBefore: 5 })).toBeNull();
    expect(buildLesson(game, analysis, { ...analysis.moves[4], bestUci: analysis.moves[4].uci })).toBeNull();
  });

  it('describes each move of a sequence from the board', () => {
    const lesson = lessonOf(scholars(), 5);
    expect(describeMove(lesson.fenAfterPlayed, 'h5f7', false)).toBe('They play Qxf7#. Checkmate.');
    const queen = lessonOf(freeQueen(), 4);
    expect(describeMove(queen.fen, 'f3h4', true)).toBe('You play Nxh4, takes their queen.');
    expect(describeMove(queen.fenAfterPlayed, 'h4e4', false)).toBe('They play Qxe4+, takes your pawn, with check.');
  });
});

describe('exchanges', () => {
  it('calls an even capture-and-recapture a trade, not a hanging piece', () => {
    const lesson = lessonOf(trade(), 6);
    expect(lesson.unit).toBe('positional');
    expect(lesson.text.happened).toContain('You played 4. Bxd5. It takes their knight, but exd5 takes your bishop back: an even trade of material. So the material is fine; what costs you is the position after the trade.');
    expect(lesson.text.happened).not.toContain('loose');
  });

  it('counts what each side took', () => {
    const fen = new Chess();
    for (const san of ['e4', 'e5', 'Qh5', 'Nc6']) fen.move(san);
    const ex = exchangeOf(fen.fen(), 'h5e5', 'c6e5')!;
    expect(ex.net).toBe(-8);
    expect(exchangeText('Nxe5', ex)).toBe('takes their pawn, but Nxe5 takes your queen back: you come out about 8 pawns down.');
    expect(exchangeOf(fen.fen(), 'g1f3', 'c6e5')).toBeNull();
  });

  it('explains a worse try that is really a trade', async () => {
    const base = lessonOf(freeQueen(), 4);
    const chess = new Chess();
    for (const san of ['e4', 'e5', 'Qh5', 'Nc6']) chess.move(san);
    const lesson = { ...base, fen: chess.fen(), color: 'w' as const, played: { uci: 'a2a3', san: 'a3' }, best: { uci: 'f1c4', san: 'Bc4' }, winBefore: 55 };
    const attempt = await judgeAttempt(lesson, 'h5e5', async () => ({ scoreCp: -900, bestMove: { from: 'c6', to: 'e5' } }));
    expect(attempt!.message).toBe('Qxe5+ takes their pawn, but Nxe5 takes your queen back: you come out about 8 pawns down. Try again.');
  });
});

describe('course order', () => {
  it('puts blunders first and groups by unit in teaching order', () => {
    const all = [scholars(), freeQueen(), hungKnight()];
    const lessons = collectLessons(all.map((f) => f.game), new Map(all.map((f) => [f.game.id, f.analysis])));
    expect(lessons.map((l) => l.cls)).toEqual(['blunder', 'blunder', 'mistake']);
    expect(groupByUnit(lessons).map((u) => u.unit)).toEqual(['hung-piece', 'missed-capture', 'allowed-mate']);
  });
});

describe('judging a try', () => {
  const lesson: Lesson = lessonOf(freeQueen(), 4);
  const never = async () => {
    throw new Error('engine should not be asked');
  };

  it('accepts the lesson move without asking the engine', async () => {
    expect((await judgeAttempt(lesson, 'f3h4', never))!.kind).toBe('best');
  });

  it('recognises the move from your game', async () => {
    const attempt = await judgeAttempt(lesson, 'd2d3', never);
    expect(attempt!.kind).toBe('game-move');
    expect(attempt!.message).toContain('move from your game');
  });

  it('welcomes a different move that is about as good, without calling it a mistake', async () => {
    const attempt = await judgeAttempt(lesson, 'g2g3', async () => ({ scoreCp: 900 }));
    expect(attempt!.kind).toBe('alternative');
    expect(attempt!.message).toContain('works too');
    expect(attempt!.message).not.toMatch(/blunder|mistake|wrong/i);
  });

  it('gives a checked reason for a worse move', async () => {
    const attempt = await judgeAttempt(lesson, 'f1a6', async () => ({ scoreCp: 0, bestMove: { from: 'b7', to: 'a6' } }));
    expect(attempt!.kind).toBe('worse');
    expect(attempt!.message).toContain('bishop on a6 loose: bxa6 wins it');
    expect(attempt!.reply!.san).toBe('bxa6');
  });

  it('says when a try allows a forced mate', async () => {
    const mate = lessonOf(scholars(), 5);
    const attempt = await judgeAttempt(mate, 'a7a6', async () => ({ scoreCp: 10_000, mateIn: 1, bestMove: { from: 'h5', to: 'f7' } }));
    expect(attempt!.message).toBe('That allows a forced checkmate in 1, starting with Qxf7#. Try again.');
  });

  it('falls back to the engine numbers when there is no simple reason', async () => {
    const attempt = await judgeAttempt(lesson, 'a2a3', async () => ({ scoreCp: 0, bestMove: { from: 'b8', to: 'c6' } }));
    expect(attempt!.kind).toBe('worse');
    expect(attempt!.message).toMatch(/about 50% winning chances instead of 99%/);
  });
});

describe('progress', () => {
  const lessons = [lessonOf(scholars(), 5), lessonOf(freeQueen(), 4), lessonOf(hungKnight(), 4)];
  const [a, b, c] = lessons.map((l) => l.id);
  const now = 1_000_000_000;

  it('moves from new to learned to practising to mastered', () => {
    expect(stageOf(a, {}, {})).toBe('new');
    expect(stageOf(a, { [a]: { learnedAt: 1, practiced: 0, perfect: 0 } }, {})).toBe('learned');
    expect(stageOf(a, {}, { [a]: { due: 0, intervalDays: 1, reps: 1, lapses: 0 } })).toBe('practising');
    expect(stageOf(a, {}, { [a]: { due: 0, intervalDays: 3, reps: 2, lapses: 0 } })).toBe('mastered');
  });

  it('practises what is due before teaching something new', () => {
    const progress = { [a]: { learnedAt: 1, practiced: 0, perfect: 0 } };
    expect(nextStep(lessons, progress, {}, now)).toEqual({ kind: 'practice', ids: [a] });
    const deck = { [a]: { due: now + 1, intervalDays: 1, reps: 1, lapses: 0 } };
    expect(nextStep(lessons, progress, deck, now)).toEqual({ kind: 'learn', id: b });
    expect(practiceQueue(lessons, progress, deck, now)).toEqual([]);
  });

  it('counts discovered, mastered and points', () => {
    const progress = { [a]: { learnedAt: 1, practiced: 2, perfect: 1 }, [b]: { learnedAt: 1, practiced: 0, perfect: 0 } };
    const deck = { [a]: { due: now + 1, intervalDays: 3, reps: 2, lapses: 0 } };
    const summary = summarise(lessons, progress, deck, now);
    expect(summary).toMatchObject({ total: 3, discovered: 2, mastered: 1, due: 1 });
    expect(summary.points).toBe(pointsOf(progress[a]) + pointsOf(progress[b]));
    expect(pointsOf(progress[a])).toBe(10 + 2 * 5 + 10);
    expect(stageOf(c, progress, deck)).toBe('new');
  });
});
