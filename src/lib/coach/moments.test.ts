import { Chess, type Color } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { AnalysedMove, GameAnalysis, MoveClass, PositionEval } from '../analysis/types';
import type { ImportedGame } from '../import/types';
import type { Lesson } from '../lessons/lesson';
import { hadMistakes, MAX_MOMENTS, pickHighlights, pickMoments } from './moments';
import { momentCopy, sayLine, sayMove, sayWrongTry } from './plain';

type Verdict = Partial<AnalysedMove> & { evalAfter?: Partial<PositionEval> };

/** A game with the engine's verdict filled in for the moves that matter. */
function fixture(userColor: Color, sans: string[], verdicts: Record<number, Verdict> = {}) {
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
  const game: ImportedGame = { id: 'g', source: 'lichess', url: '', pgn: '', playedAt: 0, userColor, result: 'loss', timeClass: 'rapid', opponent: 'rival' };
  return { game, analysis: { gameId: 'g', depth: 12, analysedAt: 0, evals, moves } as unknown as GameAnalysis };
}

const lessonAt = (f: ReturnType<typeof fixture>, ply: number): Lesson => pickMoments(f.game, f.analysis).find((l) => l.ply === ply)!;

const CASES = {
  mate: lessonAt(
    fixture('b', ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], {
      5: { cls: 'blunder', winBefore: 45, winAfter: 0, motif: 'allowed-mate', bestUci: 'g7g6', bestSan: 'g6', evalAfter: { mate: 1, best: 'h5f7' } },
    }),
    5,
  ),
  freeQueen: lessonAt(
    fixture('w', ['e4', 'e5', 'Nf3', 'Qh4', 'd3', 'Qxe4+'], {
      4: { cls: 'blunder', winBefore: 99, winAfter: 40, motif: 'missed-capture', bestUci: 'f3h4', bestSan: 'Nxh4', evalAfter: { best: 'h4f6' } },
    }),
    4,
  ),
  hungKnight: lessonAt(
    fixture('w', ['e4', 'e5', 'Nf3', 'd6', 'Nxe5', 'dxe5'], {
      4: { cls: 'mistake', winBefore: 55, winAfter: 25, motif: 'hung-piece', bestUci: 'd2d4', bestSan: 'd4', evalAfter: { best: 'd6e5' } },
    }),
    4,
  ),
  evenTrade: lessonAt(
    fixture('w', ['e4', 'Nf6', 'e5', 'Nd5', 'Bc4', 'e6', 'Bxd5', 'exd5'], {
      6: { cls: 'mistake', winBefore: 60, winAfter: 45, motif: 'hung-piece', bestUci: 'd2d4', bestSan: 'd4', evalAfter: { best: 'e6d5' } },
    }),
    6,
  ),
  positional: lessonAt(
    fixture('w', ['e4', 'e5', 'h3', 'Nf6'], {
      2: { cls: 'mistake', winBefore: 55, winAfter: 40, motif: 'positional', bestUci: 'g1f3', bestSan: 'Nf3', evalAfter: { best: 'g8f6' } },
    }),
    2,
  ),
};

describe('coach copy for a key moment', () => {
  it('asks about the move that was played', () => {
    expect(momentCopy(CASES.hungKnight).ask).toBe('You played Nxe5 here. Can you find something better?');
  });

  it('says a move allowed checkmate', () => {
    const copy = momentCopy(CASES.mate);
    expect(copy.allowed).toBe('Now their queen gives checkmate.');
    expect(copy.lesson).toContain('your king is safe');
  });

  it('treats a missed chance as missed, not as something allowed', () => {
    const copy = momentCopy(CASES.freeQueen);
    expect(copy.allowedLabel).toBe('What you missed');
    expect(copy.better).toMatch(/^Your knight .*queen/);
  });

  it('says what a bad capture gave back', () => {
    expect(momentCopy(CASES.hungKnight).allowed).toBe(
      'You take their pawn, but they take your knight back. That costs you more than you won.',
    );
  });

  it('never calls an even trade a loss', () => {
    const copy = momentCopy(CASES.evenTrade);
    expect(copy.allowed).toContain('The trade was even');
    expect(copy.needsLine).toBe(true);
    expect(copy.lesson).toBe('Before you trade, check who it helps.');
  });

  it('gives a real reason for a quiet better move', () => {
    const copy = momentCopy(CASES.positional);
    expect(copy.better).not.toContain('Its point takes a few moves');
    expect(copy.allowed).toContain('didn’t lose anything right away');
  });

  it.each(Object.entries(CASES))('keeps every message plain and short: %s', (_, lesson) => {
    const { ask, hints, better, allowed, lesson: rule } = momentCopy(lesson);
    for (const text of [ask, ...hints, better, allowed, rule]) {
      expect(text).not.toMatch(/ground|%|centipawn|eval|engine|winning chances/i);
      expect(text).toMatch(/[.?]$/);
      expect(text.length).toBeLessThan(140);
    }
    // The hints mustn't give the square away, and only the question uses notation.
    expect(hints.join(' ')).not.toContain(lesson.best.san);
    for (const text of [...hints, better, allowed, rule]) expect(text).not.toMatch(/\b[KQRBN]x?[a-h][1-8]/);
  });
});

describe('coach copy for tries and lines', () => {
  const start = CASES.hungKnight.fen;

  it('names what a wrong try loses', () => {
    expect(sayWrongTry(start, 'f3e5', 'd6e5', false).text).toBe('You take their pawn, but they take your knight back.');
  });

  it('stays honest when it has no simple reason', () => {
    expect(sayWrongTry(start, 'a2a3', 'a7a6', false).text).toBe('There’s a stronger move here.');
    expect(sayWrongTry(start, 'a2a3', undefined, false).text).toBe('There’s a stronger move here.');
  });

  it('only points at the reply when the sentence is about it', () => {
    expect(sayWrongTry(start, 'f3e5', 'd6e5', false).shows).toBe(true);
    expect(sayWrongTry(start, 'a2a3', 'a7a6', false).shows).toBe(false);
  });

  it('says a try allows a forced checkmate', () => {
    expect(sayWrongTry(start, 'a2a3', 'a7a6', true).text).toBe('After that, they can force checkmate.');
  });

  it('names a checkmate', () => {
    expect(sayMove('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toBe('Your rook gives checkmate.');
  });

  it('claims nothing about a line it doesn’t have', () => {
    expect(sayLine(CASES.positional, [])).toBeNull();
  });
});

describe('picking the moments', () => {
  const shuffle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
  const long = Array.from({ length: 12 }, () => shuffle).flat();
  const mistake = (loss: number, cls: MoveClass = 'mistake') => ({ cls, winBefore: 60, winAfter: 60 - loss, motif: 'positional' as const, bestUci: 'e2e4', bestSan: 'e4' });

  it('finds none in a clean game, and has good moves to show instead', () => {
    const { game, analysis } = fixture('w', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']);
    expect(pickMoments(game, analysis)).toEqual([]);
    expect(hadMistakes(analysis, 'w')).toBe(false);
  });

  it('caps a game with ten or more at the costliest five, in game order', () => {
    // Twelve mistakes by White, on even plies, each costing a little more than the one before.
    const { game, analysis } = fixture('w', long, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i * 4, mistake(20 + i)])));
    const plies = pickMoments(game, analysis).map((l) => l.ply);
    expect(plies).toHaveLength(MAX_MOMENTS);
    expect(plies).toEqual([28, 32, 36, 40, 44]);
  });

  it('ignores the opponent’s mistakes', () => {
    const { game, analysis } = fixture('b', long, { 4: mistake(40, 'blunder') });
    expect(pickMoments(game, analysis)).toEqual([]);
    expect(hadMistakes(analysis, 'b')).toBe(false);
  });

  it('only shows good moves it can say something true about', () => {
    const { analysis } = fixture('w', ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']);
    for (const h of pickHighlights(analysis, 'w')) expect(h.text).toMatch(/^(Your|This) .*\.$/);
  });
});
