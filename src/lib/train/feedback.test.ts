import { describe, expect, it } from 'vitest';
import { describeGain, describeSwing } from '../analysis/tactics';
import { explainSolution, explainStep, explainWrong, hintFor } from './feedback';

describe('puzzle feedback', () => {
  it('names material gains', () => {
    expect(describeGain(9)).toBe('a queen');
    expect(describeGain(3)).toBe('a piece');
    expect(describeGain(4)).toBe('a piece and a pawn');
    expect(describeGain(0)).toBe('');
  });

  it('explains a fork and what the whole line wins', () => {
    const fen = 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1';
    expect(explainSolution(fen, ['b5c7', 'e8d7', 'c7a8'])).toBe(
      'Your knight attacks their king and rook on a8 at the same time. In the end you win a rook.',
    );
  });

  it('explains checkmate', () => {
    const fen = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
    expect(explainSolution(fen, ['a1a8'])).toBe('Your rook gives checkmate.');
  });

  it('does not claim a gain from an even trade', () => {
    const fen = '3rk3/8/8/8/8/8/8/3RK3 w - - 0 1';
expect(explainSolution(fen, ['d1d8', 'e8d8'])).not.toMatch(/\bwin/);
  });

  it('shows a piece left en prise after a wrong try', () => {
    const fen = 'r3k3/8/8/8/8/8/8/4KB2 w - - 0 1';
    expect(explainWrong(fen, 'f1a6')).toBe('After that, their rook can take your bishop.');
  });

  it('says plainly when no simple reason exists', () => {
    expect(explainWrong('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a2')).toContain('a stronger move');
  });

  it('hints at the piece without giving the move away', () => {
    expect(hintFor('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8')).toBe('Look for a check with your rook. It’s lit up on the board.');
  });

  it('says what a right move does partway through a puzzle', () => {
    expect(explainStep('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7')).toBe('Your knight attacks their king and rook on a8 at the same time.');
  });

  it('names what was given up as well as what was won', () => {
    expect(describeSwing('4k3/8/8/8/8/8/8/4KN2 w - - 0 1', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'b')).toBe('a knight');
    expect(describeSwing('r3k3/8/1N6/8/8/8/8/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'w')).toBe('a rook for a knight');
    expect(describeSwing('4k3/8/8/8/8/8/8/4K3 w - - 0 1', '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'w')).toBeNull();
  });
});
