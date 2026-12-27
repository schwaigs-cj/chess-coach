import { describe, expect, it } from 'vitest';
import { ENDGAMES } from '../endgames';
import type { ImportedGame } from '../import/types';
import type { AnalysedMove, GameAnalysis } from '../analysis/types';
import { OPENINGS } from '../openings/library';
import { cropOf, placed, sideFor, squareAt } from './crop';
import { endgameScene, gameScene, openingScene, START, walkedInto } from './scenes';

describe('cropOf', () => {
  it('keeps the squares that matter in the picture', () => {
    for (const orientation of ['w', 'b'] as const)
      for (const focus of [['a1', 'c2'], ['g8', 'h6'], ['e4', 'e5']]) {
        const { col, row } = cropOf(START.fen, orientation, 4, 4, focus);
        for (const s of focus.map((f) => squareAt(f, orientation))) {
          expect(s.col).toBeGreaterThanOrEqual(col);
          expect(s.col).toBeLessThan(col + 4);
          expect(s.row).toBeGreaterThanOrEqual(row);
          expect(s.row).toBeLessThan(row + 4);
        }
      }
  });

  it('never leaves the board, and never shows an empty one', () => {
    for (const scene of [START, ...OPENINGS.map(openingScene), ...ENDGAMES.map(endgameScene)])
      for (const [cols, rows] of [[4, 4], [4, 3], [8, 4], [8, 1]]) {
        const { col, row } = cropOf(scene.fen, scene.orientation, cols, rows, scene.focus);
        expect(col).toBeGreaterThanOrEqual(0);
        expect(col + cols).toBeLessThanOrEqual(8);
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row + rows).toBeLessThanOrEqual(8);
        expect(placed(scene.fen, scene.orientation).some((p) => p.col >= col && p.col < col + cols && p.row >= row && p.row < row + rows)).toBe(true);
      }
  });
});

describe('walkedInto', () => {
  const scene = (fen: string, from: string, to: string) => ({ fen, orientation: 'b' as const, focus: [], arrow: { from, to } });

  it('names the piece and what can take it', () => {
    expect(walkedInto(scene('3qk3/8/8/2P5/8/8/8/4K3 b - - 0 1', 'd8', 'd6'))).toBe('Your queen walked into a pawn');
  });

  it('says nothing about a safe move, a fair trade or a missing arrow', () => {
    expect(walkedInto(scene('3qk3/8/8/8/8/8/8/4K3 b - - 0 1', 'd8', 'd6'))).toBeNull();
    expect(walkedInto(scene('3qk3/8/8/2P5/8/3Q4/8/3RK3 b - - 0 1', 'd8', 'd3'))).toBeNull();
    expect(walkedInto(START)).toBeNull();
  });
});

describe('gameScene', () => {
  const game = { id: 'g', userColor: 'b', opponent: 'sam' } as ImportedGame;
  const move = (loss: number, uci: string, color: 'w' | 'b', cls: AnalysedMove['cls']) => ({ loss, uci, color, cls, san: uci, fenBefore: START.fen }) as AnalysedMove;

  it('shows the player’s costliest mistake, not the opponent’s', () => {
    const analysis = { moves: [move(90, 'e2e4', 'w', 'blunder'), move(20, 'a7a6', 'b', 'mistake'), move(50, 'g8f6', 'b', 'blunder')] } as GameAnalysis;
    expect(gameScene(game, analysis)).toMatchObject({ arrow: { from: 'g8', to: 'f6' }, caption: 'You played g8f6 against sam', orientation: 'b' });
  });

  it('draws no arrow when there is no mistake to point at', () => {
    expect(gameScene(game, { moves: [move(1, 'e2e4', 'w', 'good')] } as GameAnalysis).arrow).toBeUndefined();
    expect(gameScene(game, undefined).arrow).toBeUndefined();
  });
});

describe('sideFor', () => {
  it('fits every piece of every endgame drill', () => {
    for (const e of ENDGAMES) {
      const { fen, orientation } = endgameScene(e);
      const side = sideFor(fen, orientation, 4);
      const { col, row } = cropOf(fen, orientation, side, side);
      expect(placed(fen, orientation).every((p) => p.col >= col && p.col < col + side && p.row >= row && p.row < row + side)).toBe(true);
    }
  });
});
