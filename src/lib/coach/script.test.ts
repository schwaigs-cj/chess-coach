import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { labelMoves } from '../analysis/labels';
import type { AnalysedMove } from '../analysis/types';
import { canRetry, coachLine, introLine, keyMoments, speakSan, stepKeyMoment, toSpeech } from './script';

function game(sans: string[], verdicts: Record<number, Partial<AnalysedMove>> = {}) {
  const chess = new Chess();
  return sans.map((san, ply): AnalysedMove => {
    const fenBefore = chess.fen();
    const m = chess.move(san);
    const uci = m.from + m.to + (m.promotion ?? '');
    return {
      ply, color: m.color, san: m.san, uci, fenBefore,
      winBefore: 50, winAfter: 50, loss: 0, cls: 'best', phase: 'opening', bestUci: uci,
      ...verdicts[ply],
    };
  });
}

// 1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6?? 4. Qxf7# — with a slip by White on move 2 as well.
const SANS = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'];
const moves = game(SANS, {
  2: { cls: 'inaccuracy', loss: 6, winBefore: 54, winAfter: 48, bestUci: 'g1f3', bestSan: 'Nf3' },
  5: {
    cls: 'blunder', loss: 50, winBefore: 50, winAfter: 0, motif: 'allowed-mate',
    bestUci: 'd8e7', bestSan: 'Qe7', punishSan: 'Qxf7#',
  },
});
const labels = labelMoves({ moves });

describe('spoken moves', () => {
  it('spells out notation', () => {
    expect(speakSan('Nf3')).toBe('knight f3');
    expect(speakSan('exd5')).toBe('e takes d5');
    expect(speakSan('Qxf7#')).toBe('queen takes f7, checkmate');
    expect(speakSan('Rae1+')).toBe('rook a e1, check');
    expect(speakSan('O-O-O')).toBe('castles queenside');
    expect(speakSan('e8=Q+')).toBe('e8 promotes to a queen, check');
  });

  it('turns moves and percentages inside sentences into words', () => {
    expect(toSpeech('Nf6 allows Qxf7#. Chances went from 50% to 0%.')).toBe(
      'knight f6 allows queen takes f7, checkmate. Chances went from 50 percent to 0 percent.',
    );
  });
});

describe('coach lines', () => {
  it('names the player, the label and the engine reason, from the analysis only', () => {
    const line = coachLine(moves[5], labels[5], 'b');
    expect(line.text).toContain('You played Nf6. Blunder.');
    expect(line.text).toContain('allows a forced checkmate, starting with Qxf7#');
    expect(line.text).toContain('Your winning chances went from 50% to 0%.');
    expect(line.tone).toBe('warn');
    expect(line.speech).toContain('queen takes f7, checkmate');
  });

  it("frames the opponent's slip as the player's chance", () => {
    const line = coachLine(moves[5], labels[5], 'w');
    expect(line.text).toContain('Your opponent played Nf6.');
    expect(line.text).toContain('Your winning chances went from 50% to 100%.');
    expect(line.tone).toBe('praise');
  });

  it('keeps quiet moves short and never claims a swing that did not happen', () => {
    const line = coachLine(moves[0], labels[0], 'w');
    expect(line.text).toBe('You played e4. Book. e4 is standard opening theory.');
  });

  it('opens with the real tally', () => {
    const intro = introLine(moves, labels, 'b');
    expect(intro.text).toContain('1 moment where you lost ground');
  });
});

describe('key moments', () => {
  it('stops at blunders and great moves, not inaccuracies', () => {
    const keys = keyMoments(moves, labels);
    expect(keys).toContain(5);
    expect(keys).not.toContain(2);
    expect(stepKeyMoment(keys, 0, 1)).toBe(keys[0] + 1);
    expect(stepKeyMoment(keys, 0, -1)).toBeUndefined();
    expect(stepKeyMoment(keys, 99, -1)).toBe(keys[keys.length - 1] + 1);
  });

  it('offers a retry only on your own slips with a better move', () => {
    expect(canRetry(moves[5], labels[5], 'b')).toBe(true);
    expect(canRetry(moves[5], labels[5], 'w')).toBe(false);
    expect(canRetry(moves[2], labels[2], 'w')).toBe(false);
  });
});

describe('consequence lines', async () => {
  const { engineLine, stepLine } = await import('./line');
  const fake = (ucis: string[]) => {
    let i = 0;
    return {
      name: 'fake',
      bestMove: async () => {
        const u = ucis[i++];
        return u ? { from: u.slice(0, 2), to: u.slice(2, 4) } : null;
      },
      evaluate: async () => ({ scoreCp: 0 }),
      dispose: () => undefined,
    };
  };

  it('plays the stored reply first and stops at checkmate', async () => {
    const steps = await engineLine(fake(['e1e2']), moves[6].fenBefore, 'h5f7');
    expect(steps).toHaveLength(1);
    expect(steps[0].mate).toBe(true);
    const line = stepLine(steps[0], 'b', 0, 1, 0);
    expect(line.text).toBe("Your opponent's best reply is Qxf7#, taking the pawn. Checkmate.");
  });

  it('continues with engine moves and ends with the evaluation', async () => {
    // From the start: 1. e4 e5 2. Nf3 (engine), then stop at the length limit.
    const steps = await engineLine(fake(['e7e5', 'g1f3']), new Chess().fen(), 'e2e4', 3);
    expect(steps.map((s) => s.san)).toEqual(['e4', 'e5', 'Nf3']);
    const last = stepLine(steps[2], 'b', 2, 3, 42);
    expect(last.text).toBe("Then your opponent plays Nf3. That's why the engine gives you about 42% here.");
    expect(stepLine(steps[1], 'b', 1, 3, 42).text).toBe('Then you play e5.');
  });
});

describe('why the better move works', async () => {
  const { engineLine, betterStepLine } = await import('./line');
  const replies = (ucis: string[]) => {
    let i = 0;
    return {
      name: 'fake',
      bestMove: async () => {
        const u = ucis[i++];
        return u ? { from: u.slice(0, 2), to: u.slice(2, 4) } : null;
      },
      evaluate: async () => ({ scoreCp: 0 }),
      dispose: () => undefined,
    };
  };

  it('plays the better move, the reply and the follow-up, each with a reason', async () => {
    // White played Qh5 on move 2; the better line is 2. Nf3 Nc6 3. Bb5.
    const steps = await engineLine(replies(['b8c6', 'f1b5']), moves[2].fenBefore, 'g1f3', 3);
    const text = steps.map((_, i) => betterStepLine(steps, i, true, moves[2], 'w').text);
    expect(text[0]).toContain('Nf3 was better than Qh5. It develops your knight toward the center');
    expect(text[1]).toContain("best reply is Nc6. It");
    expect(text[2]).toContain('Then you play Bb5. It develops your bishop');
    expect(text[2]).toContain('winning chances near 54%, instead of 48% after Qh5.');
  });
});

describe('retrying the game move', async () => {
  const { gameMoveAgain } = await import('./script');
  it('says what it cost without naming the better move', () => {
    const text = gameMoveAgain(moves[5]);
    expect(text).toBe(
      "That's the move from your game. It took your winning chances from 50% to 0%. Qxf7# is the reply that punishes it. Try something else.",
    );
    expect(text).not.toContain('Qe7');
  });
});
