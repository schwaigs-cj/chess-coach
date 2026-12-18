import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { countLabels, labelMoves, sacrificed } from './labels';
import type { AnalysedMove, MoveClass } from './types';

/** Builds analysed moves for a game, with per-move overrides for the engine's verdict. */
function game(sans: string[], verdicts: Record<number, Partial<AnalysedMove> & { cls?: MoveClass }> = {}) {
  const chess = new Chess();
  const moves: AnalysedMove[] = sans.map((san, ply) => {
    const fenBefore = chess.fen();
    const m = chess.move(san);
    const uci = m.from + m.to + (m.promotion ?? '');
    return {
      ply,
      color: m.color,
      san: m.san,
      uci,
      fenBefore,
      winBefore: 50,
      winAfter: 50,
      loss: 0,
      cls: 'best',
      phase: 'opening',
      bestUci: uci,
      ...verdicts[ply],
    };
  });
  return { moves };
}

describe('review labels', () => {
  it('marks opening theory as book', () => {
    const labels = labelMoves(game(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']));
    expect(labels).toEqual(['book', 'book', 'book', 'book', 'book', 'book']);
  });

  it('leaves book once the game leaves the library', () => {
    const labels = labelMoves(game(['e4', 'e5', 'Ke2', 'Nc6'], { 2: { bestUci: 'g1f3' } }));
    expect(labels.slice(0, 2)).toEqual(['book', 'book']);
    expect(labels[2]).toBe('excellent');
    expect(labels[3]).toBe('best');
  });

  it('passes engine grades through and finds misses', () => {
    const labels = labelMoves(
      game(['a3', 'h6', 'a4', 'h5', 'b3', 'g6'], {
        0: { cls: 'good', loss: 3, bestUci: 'e2e4' },
        1: { cls: 'inaccuracy', loss: 6 },
        2: { cls: 'blunder', loss: 25, motif: 'hung-piece' },
        3: { cls: 'mistake', loss: 12, motif: 'positional', winAfter: 60 },
        4: { cls: 'mistake', loss: 15, motif: 'missed-capture' },
      }),
    );
    expect(labels.slice(0, 5)).toEqual(['good', 'inaccuracy', 'blunder', 'miss', 'miss']);
  });

  it('calls punishing a mistake great, but not grabbing a hanging piece', () => {
    const punished = labelMoves(game(['a3', 'h6', 'b3'], { 1: { cls: 'mistake', loss: 12, motif: 'positional' } }));
    expect(punished[2]).toBe('great');
    const grabbed = labelMoves(game(['Nf3', 'e5', 'Ng5', 'Qxg5'], { 2: { cls: 'blunder', loss: 22, motif: 'hung-piece' } }));
    expect(grabbed[3]).toBe('best');
  });

  it('spots sacrifices', () => {
    // Bxf7+ gives up the bishop: the king can take it.
    const fen = 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    expect(sacrificed(fen, 'c4f7')).toBeGreaterThanOrEqual(2);
    expect(sacrificed(fen, 'e1g1')).toBe(0);
    // Trading knights is not a sacrifice.
    const trade = 'rnbqkb1r/pppp1ppp/8/4n3/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 1';
    expect(sacrificed(trade, 'f3e5')).toBe(0);
  });

  it('counts labels per side', () => {
    const g = game(['e4', 'e5', 'a3'], { 2: { cls: 'inaccuracy', loss: 6 } });
    const labels = labelMoves(g);
    expect(countLabels(g, labels, 'w')).toMatchObject({ book: 1, inaccuracy: 1 });
    expect(countLabels(g, labels, 'b')).toMatchObject({ book: 1 });
  });
});
