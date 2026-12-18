import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { analyseGame, parseClocks, parseTimeControl } from './analyseGame';
import { classify, moveAccuracy, winPercent } from './math';
import { isFork, materialWonBy, phaseOf } from './tactics';
import { startStockfish } from '../testing/nodeStockfish';

describe('math', () => {
  it('maps evaluations to winning chances', () => {
    expect(winPercent({ cp: 0 })).toBe(50);
    expect(winPercent({ cp: 100 })).toBeGreaterThan(58);
    expect(winPercent({ cp: 100 })).toBeLessThan(60);
    expect(winPercent({ cp: 10_000 })).toBeGreaterThan(99.9);
    expect(winPercent({ cp: -10_000 })).toBeLessThan(0.1);
  });
  it('grades moves', () => {
    expect(moveAccuracy(50, 55)).toBe(100);
    expect(moveAccuracy(50, 20)).toBeLessThan(30);
    expect(classify(0, true)).toBe('best');
    expect(classify(2, false)).toBe('good');
    expect(classify(7, false)).toBe('inaccuracy');
    expect(classify(12, false)).toBe('mistake');
    expect(classify(30, false)).toBe('blunder');
  });
});

describe('tactics', () => {
  it('sees free material', () => {
    // Black knight on e5 is attacked by the f3 knight and undefended.
    const fen = 'rnbqkb1r/pppp1ppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 1';
    expect(materialWonBy(fen, 'f3e5')).toBe(3);
    // A defended pawn taken by a knight wins nothing.
    const defended = 'rnbqkbnr/ppp2ppp/3p4/4p3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 1';
    expect(materialWonBy(defended, 'f3e5')).toBe(0);
  });
  it('sees a knight fork', () => {
    // Nc7+ hits the king on e8 and the rook on a8.
    const fen = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
    expect(isFork(fen, 'b5c7')).toBe(true);
    expect(isFork(fen, 'b5a3')).toBe(false);
  });
  it('splits the game into phases', () => {
    expect(phaseOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 0)).toBe('opening');
    expect(phaseOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 30)).toBe('middlegame');
    expect(phaseOf('8/5pk1/6p1/8/3R4/6P1/5PK1/3r4 w - - 0 40', 80)).toBe('endgame');
  });
});

describe('clock parsing', () => {
  const pgn = '[TimeControl "600+5"]\n\n1. e4 {[%clk 0:10:03]} e5 {[%clk 0:09:58.5]} *';
  it('reads clocks and time control', () => {
    expect(parseClocks(pgn, 2)).toEqual([603_000, 598_500]);
    expect(parseClocks(pgn, 3)).toBeNull();
    expect(parseTimeControl(pgn)).toEqual({ baseMs: 600_000, incrementMs: 5000 });
  });
});

describe('analyseGame with Stockfish', () => {
  let engine: Awaited<ReturnType<typeof startStockfish>>;
  beforeAll(async () => {
    engine = await startStockfish(12);
  });
  afterAll(() => engine.stop());

  it("flags walking into Scholar's mate", async () => {
    const analysis = await analyseGame('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0', engine.evaluate, {
      gameId: 't1',
      depth: 12,
    });
    expect(analysis).not.toBeNull();
    const nf6 = analysis!.moves[5];
    expect(nf6.san).toBe('Nf6');
    expect(nf6.cls).toBe('blunder');
    expect(nf6.motif).toBe('allowed-mate');
    expect(nf6.punishSan).toBe('Qxf7#');
    expect(analysis!.counts.b.blunder).toBeGreaterThanOrEqual(1);
    expect(analysis!.accuracy.w).toBeGreaterThan(analysis!.accuracy.b);
    expect(analysis!.evals).toHaveLength(8);
  }, 30_000);

  it('flags a hung piece', async () => {
    // 3...Qg5 puts the queen where the f3 knight takes it for free.
    const analysis = await analyseGame('1. e4 e5 2. Nf3 Nc6 3. Bc4 Qg5 4. Nxg5 *', engine.evaluate, {
      gameId: 't2',
      depth: 12,
    });
    const qg5 = analysis!.moves[5];
    expect(qg5.cls).toBe('blunder');
    expect(qg5.motif).toBe('hung-piece');
    expect(qg5.punishSan).toBe('Nxg5');
  }, 30_000);

  it('returns null for an unreadable game', async () => {
    expect(await analyseGame('not a game', engine.evaluate, { gameId: 't3', depth: 12 })).toBeNull();
  });
});
