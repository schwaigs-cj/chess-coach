import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import {
  evaluationWin,
  finishedWin,
  playVariationMove,
  standing,
  startVariation,
  stepVariation,
  variationFen,
  variationText,
} from './explore';

// After 1. e4 e5 2. Nf3, Black to move: the branch point for trying Nc6 instead of d6.
const chess = new Chess();
['e4', 'e5', 'Nf3'].forEach((m) => chess.move(m));
const ROOT = chess.fen();

describe('variations', () => {
  it('plays moves for both sides from the branch point', () => {
    let v = startVariation(3, ROOT);
    v = playVariationMove(v, 'b8c6')!;
    v = playVariationMove(v, { from: 'f1', to: 'b5' })!;
    expect(v.moves.map((m) => m.san)).toEqual(['Nc6', 'Bb5']);
    expect(v.at).toBe(2);
    expect(variationText(v)).toBe('2… Nc6 3. Bb5');
    expect(variationFen(v)).toBe(v.moves[1].fenAfter);
  });

  it('rejects illegal moves', () => {
    expect(playVariationMove(startVariation(3, ROOT), 'e1e3')).toBeNull();
  });

  it('keeps the line when replaying the stored next move, and branches otherwise', () => {
    let v = startVariation(3, ROOT);
    v = playVariationMove(playVariationMove(playVariationMove(v, 'b8c6')!, 'f1b5')!, 'a7a6')!;
    const back = stepVariation(v, -2);
    expect(back.at).toBe(1);
    expect(variationFen(back)).toBe(v.moves[0].fenAfter);
    const same = playVariationMove(back, 'f1b5')!;
    expect(same.moves).toHaveLength(3);
    expect(same.at).toBe(2);
    const other = playVariationMove(back, 'f1c4')!;
    expect(other.moves.map((m) => m.san)).toEqual(['Nc6', 'Bc4']);
  });

  it('clamps stepping to the line', () => {
    const v = playVariationMove(startVariation(0, new Chess().fen()), 'e2e4')!;
    expect(stepVariation(v, -5).at).toBe(0);
    expect(stepVariation(v, 5).at).toBe(1);
    expect(variationText(v)).toBe('1. e4');
  });
});

describe('standing', () => {
  it('turns evaluations into the eval bar scale', () => {
    expect(evaluationWin({ scoreCp: 0 })).toBe(50);
    expect(evaluationWin({ scoreCp: 0, mateIn: 3 })).toBe(100);
    expect(evaluationWin({ scoreCp: 0, mateIn: -2 })).toBe(0);
  });

  it('speaks from the player’s side', () => {
    expect(standing(ROOT, 70, 'w')).toBe('Your winning chances here: about 70%.');
    expect(standing(ROOT, 70, 'b')).toBe('Your winning chances here: about 30%.');
    expect(standing(ROOT, null, 'w')).toBe('Checking the position…');
  });

  it('knows a mate when it sees one', () => {
    const mate = new Chess();
    ['f3', 'e5', 'g4', 'Qh4#'].forEach((m) => mate.move(m));
    expect(finishedWin(mate.fen())).toBe(0);
    expect(standing(mate.fen(), null, 'b')).toBe('Checkmate. You win this line.');
    expect(finishedWin(ROOT)).toBeNull();
  });
});
