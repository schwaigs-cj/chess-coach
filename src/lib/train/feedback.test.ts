import { describe, expect, it } from 'vitest';
import { describeGain, explainSolution, explainWrong, hintFor } from './feedback';

describe('puzzle feedback', () => {
  it('names material gains', () => {
    expect(describeGain(9)).toBe('a queen');
    expect(describeGain(3)).toBe('a piece');
    expect(describeGain(4)).toBe('a piece and a pawn');
    expect(describeGain(0)).toBe('');
  });

  it('explains a fork and what the whole line wins', () => {
    const fen = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
    const text = explainSolution(fen, ['b5c7', 'e8d7', 'c7a8']);
    expect(text).toMatch(/^You play Nc7\+, hits their (king on e8 and rook on a8|rook on a8 and king on e8) at once\./);
    expect(text).toContain('You play Nxa8, takes their rook.');
    expect(text).toContain('Overall the line wins a rook.');
  });

  it('explains checkmate', () => {
    const fen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
    expect(explainSolution(fen, ['a1a8'])).toBe('You play Ra8#. Checkmate.');
  });

  it('does not claim a gain from an even trade', () => {
    const fen = '3rk3/8/8/8/8/8/8/3RK3 w - - 0 1';
    expect(explainSolution(fen, ['d1d8', 'e8d8'])).toBe('You play Rxd8+, takes their rook, with check.');
  });

  it('shows a piece left en prise after a wrong try', () => {
    const fen = 'r3k3/8/8/8/8/8/8/4KB2 w - - 0 1';
    expect(explainWrong(fen, 'f1a6')).toBe('After Ba6, Rxa6 takes your bishop on a6 for free.');
  });

  it('says plainly when no simple reason exists', () => {
    expect(explainWrong('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a2')).toContain("isn't the move this position calls for");
  });

  it('hints at the piece without giving the move away', () => {
    expect(hintFor('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toBe('Hint: look for a check with your rook on a1.');
  });
});
