import { describe, expect, it } from 'vitest';
import type { Engine } from '../engine';
import { makeJudge } from './judge';

const engineScoring = (scoreCp: number): Engine => ({
  name: 'fake',
  bestMove: async () => null,
  evaluate: async () => ({ scoreCp }),
  dispose: () => undefined,
});

// Any legal, non-final position works: the fake engine decides the score.
const FEN = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2';

describe('retry judge', () => {
  it('accepts a different move that keeps nearly all the winning chances', async () => {
    const judge = makeJudge(engineScoring(0), { color: 'w', winBefore: 52 });
    expect(await judge(FEN)).toBe(true);
  });

  it('rejects a move that gives ground away', async () => {
    const judge = makeJudge(engineScoring(-300), { color: 'w', winBefore: 52 });
    expect(await judge(FEN)).toBe(false);
  });

  it('always accepts checkmate', async () => {
    const mate = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    const judge = makeJudge(engineScoring(-10000), { color: 'b', winBefore: 90 });
    expect(await judge(mate)).toBe(true);
  });
});
