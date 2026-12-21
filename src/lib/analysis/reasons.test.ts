import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { explainMove } from './explain';
import { gainOn, reasonsFor, sayReasons } from './reasons';
import { applyUci, uciOf } from './tactics';
import type { AnalysedMove } from './types';

/** What the coach says a move does, from a position and the move in normal notation. */
function why(fen: string, san: string, mine = true) {
  const said = sayReasons(reasonsFor(fen, uciOf(fen, san)!, mine), 3);
  return said ? said.does + said.then : '';
}
const after = (...sans: string[]) => {
  const chess = new Chess();
  sans.forEach((san) => chess.move(san));
  return chess.fen();
};

describe('why a move is good', () => {
  it('develops pieces and takes the center', () => {
    expect(why(after('e4', 'e5'), 'Nf3')).toContain('develops your knight toward the center');
    expect(why(after(), 'e4')).toBe('takes control of the center and opens a path for your bishop on f1');
    expect(why(after('e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'), 'O-O')).toContain('gets your king to safety');
  });

  it('names a fork and what it wins', () => {
    const text = why('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+');
    expect(text).toContain('forks their king on e8 and rook on a8');
    expect(text).toContain('so you win at least a rook');
  });

  it('does not call it a fork when the forking piece can be taken', () => {
    expect(why('r2qk3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+')).not.toContain('fork');
  });

  it('sees pins, skewers and uncovered attacks', () => {
    expect(why('4k3/8/2n5/8/8/8/4B3/4K3 w - - 0 1', 'Bb5')).toContain('pins their knight on c6 to the king');
    expect(why('4r3/8/8/4k3/8/8/8/R5K1 w - - 0 1', 'Re1+')).toContain('checks the king with their rook on e8 lined up behind it');
    expect(why('3q2k1/8/8/8/3N4/8/8/3R2K1 w - - 0 1', 'Nf5')).toContain('uncovers an attack on their queen on d8 from your rook on d1');
  });

  it('counts recaptures before calling material won', () => {
    expect(why('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'Rxd5')).toContain('wins their knight on d5 for free');
    expect(why('4k3/8/4p3/3r4/8/4N3/8/4K3 w - - 0 1', 'Nxd5')).toContain('wins their rook on d5 for your knight');
    expect(why('4k3/8/4p3/3n4/8/4N3/8/4K3 w - - 0 1', 'Nxd5')).toContain('trades knights');
    // The capturing side leaves its own queen to be taken, so nothing is won for free.
    expect(why('3rk3/8/8/n7/3Q4/8/8/R3K3 w - - 0 1', 'Rxa5')).not.toContain('for free');
  });

  it('ignores defenders that are pinned', () => {
    // The e6 pawn guards d5 but is pinned to its king by the rook on e1.
    expect(gainOn(new Chess('4k3/8/4p3/3n4/8/2N5/8/4R1K1 w - - 0 1'), 'd5')).toBe(3);
  });

  it('says when a move gets out of trouble', () => {
    const fen = '4k3/8/8/4p3/3N4/8/8/4K3 w - - 0 1';
    expect(why(fen, 'Nf3')).toContain('moves your knight on d4 out of danger');
    expect(why(after('e4', 'e5', 'Qh5', 'Nc6', 'Bc4'), 'Qe7')).toContain('stops the threat of Qxf7#');
  });

  it('words the same facts for the other side', () => {
    expect(why('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'Nc7+', false)).toContain('forks your king on e8 and rook on a8');
  });

  it('says nothing rather than inventing a reason', () => {
    expect(why(after('e4', 'e5'), 'a3')).toBe('');
  });
});

describe('explaining a slip', () => {
  const slip = (fen: string, san: string, best: string, extra: Partial<AnalysedMove>): AnalysedMove => ({
    ply: 4, color: 'w', san, uci: uciOf(fen, san)!, fenBefore: fen, winBefore: 55, winAfter: 40, loss: 15,
    cls: 'mistake', phase: 'opening', bestUci: uciOf(fen, best), bestSan: best, ...extra,
  });

  it('gives the better move a reason instead of saying ground was lost', () => {
    const text = explainMove(slip(after('e4', 'e5'), 'a3', 'Nf3', { motif: 'positional' }));
    expect(text).toBe(
      'a3 spends a turn without bringing a piece out. Nf3 was better: it develops your knight toward the center and attacks their pawn on e5.',
    );
  });

  it('says what the reply does to you', () => {
    const fen = 'r3k3/8/8/1n6/8/P7/7P/R3K3 w - - 0 1';
    const text = explainMove(slip(fen, 'h3', 'a4', { motif: 'tactic', phase: 'endgame', punishSan: 'Nxa3' }));
    expect(applyUci(fen, 'h2h3')).not.toBeNull();
    expect(text).not.toMatch(/loses ground|gives ground/);
    expect(text).toContain('a4 was better: it');
  });

  it('never falls back to "loses ground"', () => {
    for (const motif of ['tactic', 'positional', 'allowed-fork', 'hung-piece', 'missed-capture'] as const)
      expect(explainMove(slip(after('e4', 'e5'), 'a3', 'h3', { motif }))).not.toMatch(/ground/);
  });
});
