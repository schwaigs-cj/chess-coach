// "Show me" lessons: the general technique behind each basic mate, in plain
// words, with a recipe the coach then follows from any position.

import type { CoachMove, HeavyPiece, StepKind } from './boxMate';

export type Technique = {
  id: string;
  title: string;
  /** The drill in ENDGAMES that practises it. */
  endgameId: string;
  pieces: HeavyPiece[];
  /** The whole idea in one sentence. */
  idea: string;
  /** Words the lesson uses, defined up front. */
  terms: { term: string; meaning: string }[];
  /** The recipe, checked in order every move. Each demo move points at one. */
  recipe: { kind: StepKind[]; name: string; text: string }[];
  /** Where the demo starts unless the learner asks for a new position. */
  startFen: string;
};

export const TECHNIQUES: Technique[] = [
  {
    id: 'ladder',
    title: 'The ladder mate',
    endgameId: 'two-rooks',
    pieces: ['r', 'r'],
    idea: 'Two rooks take turns: one holds a line the king can’t cross, the other checks on the next line. The king climbs down the ladder to the edge, one step at a time.',
    terms: [
      { term: 'The box', meaning: 'The squares the enemy king can still reach. It’s tinted on the board.' },
      { term: 'Fence', meaning: 'A rook’s rank or file. The king can’t step onto it.' },
      { term: 'Rung', meaning: 'Each check pushes the king back one line, like stepping down a ladder.' },
    ],
    recipe: [
      { kind: ['mate'], name: 'Mate on the edge', text: 'With the king on the edge, check along it while the other rook guards the line in front.' },
      { kind: ['escape'], name: 'Keep the rooks far away', text: 'If the king walks up to a rook, slide it to the far side of the board on the same line. The fence stays.' },
      { kind: ['check', 'shrink'], name: 'Step down a rung', text: 'The rook that isn’t fencing checks on the next line toward the edge. Now it is the fence.' },
      { kind: ['wait', 'king'], name: 'Line them up', text: 'If a check would be unsafe, move a rook so the next check works.' },
    ],
    startFen: '8/8/4k3/8/8/8/R7/1R2K3 w - - 0 1',
  },
  {
    id: 'rook-box',
    title: 'Closing the box with a rook',
    endgameId: 'rook-mate',
    pieces: ['r'],
    idea: 'The rook draws a box around the enemy king. Your king walks up to help, and every time you can, the rook makes the box smaller, until the king is stuck on the edge.',
    terms: [
      { term: 'The box', meaning: 'The squares the enemy king can still reach. It’s tinted on the board.' },
      { term: 'Shrink', meaning: 'Move the rook one line closer to the king, so the box gets smaller.' },
      { term: 'Opposition', meaning: 'The two kings face each other with one square between them.' },
      { term: 'Waiting move', meaning: 'A rook move that keeps the box the same size, to pass the turn.' },
    ],
    recipe: [
      { kind: ['mate'], name: 'Mate', text: 'When the king is on the edge and the kings face each other, check along the edge.' },
      { kind: ['escape'], name: 'Save the rook', text: 'If the king attacks your rook, slide it to the far end of its line. The box stays the same.' },
      { kind: ['shrink', 'check'], name: 'Shrink the box', text: 'Move the rook one line closer, if your king guards it or the enemy king can’t reach it.' },
      { kind: ['king'], name: 'Bring your king', text: 'Otherwise walk your king toward the enemy king. It guards the rook and takes squares away.' },
      { kind: ['wait'], name: 'Waiting move', text: 'If the kings face each other but it isn’t mate yet, pass with a rook move. The king has to step away, and then you can push again.' },
    ],
    startFen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
  },
  {
    id: 'queen-box',
    title: 'Closing the box with a queen',
    endgameId: 'queen-mate',
    pieces: ['q'],
    idea: 'The queen alone can squeeze the king to the edge: keep it a knight’s jump away from the king and follow it. Then bring your king and mate. Never take the last square, or it’s stalemate.',
    terms: [
      { term: 'The box', meaning: 'The squares the enemy king can still reach. It’s tinted on the board.' },
      { term: 'Knight’s jump', meaning: 'The queen sits where a knight on the king’s square could jump to. From there it fences two lines at once.' },
      { term: 'Stalemate', meaning: 'The king has no legal move but isn’t in check. It’s a draw, so always leave it a square until you mate.' },
    ],
    recipe: [
      { kind: ['mate'], name: 'Mate', text: 'With your king next to the edge, put the queen right in front of the enemy king, guarded by your king.' },
      { kind: ['escape'], name: 'Keep the queen safe', text: 'If the king attacks the queen, move it away along its lines. The box stays.' },
      { kind: ['shrink', 'check'], name: 'Shrink the box', text: 'Follow the king a knight’s jump away. Each time it steps back, the queen steps in.' },
      { kind: ['wait'], name: 'Hold the box', text: 'Once the king is on the edge, move the queen only to keep it there. Leave it a square to step to.' },
      { kind: ['king'], name: 'Bring your king', text: 'The queen can’t mate alone. Walk your king over until it’s near the trapped king.' },
    ],
    startFen: '8/8/8/4k3/8/8/3Q4/4K3 w - - 0 1',
  },
];

export const techniqueById = (id: string) => TECHNIQUES.find((t) => t.id === id);
export const techniqueForEndgame = (endgameId: string) => TECHNIQUES.find((t) => t.endgameId === endgameId);

/** Which recipe step a coach move belongs to. */
export const recipeIndex = (technique: Technique, kind: StepKind) =>
  Math.max(0, technique.recipe.findIndex((r) => r.kind.includes(kind)));

const PIECE: Record<HeavyPiece, string> = { r: 'rook', q: 'queen' };

/** One line about a coach move, in the coach's voice. */
export function explain(technique: Technique, move: CoachMove, san: string): string {
  const piece = PIECE[technique.pieces[0]];
  const squares = (n: number) => `${n} square${n === 1 ? '' : 's'}`;
  switch (move.kind) {
    case 'mate':
      return `${san}. Checkmate: the king is in check and every square it could go to is covered.`;
    case 'escape':
      return `${san}. The king was attacking the ${piece}, so it moves away, keeping the same fence. Box: ${squares(move.boxAfter)}.`;
    case 'check':
      return `${san}, check. The king has to step back, and the box shrinks from ${squares(move.boxBefore)} to ${squares(move.boxAfter)}.`;
    case 'shrink':
      return `${san}. The ${piece} moves one line closer. The box shrinks from ${squares(move.boxBefore)} to ${squares(move.boxAfter)}.`;
    case 'king':
      return technique.pieces.length === 2
        ? `${san}. The king comes over to line the rooks up safely.`
        : `${san}. Bring your king closer. The ${piece} can’t finish the job alone.`;
    case 'wait':
      if (technique.pieces.length === 2) return `${san}. A rook steps aside so the next check is safe.`;
      return move.boxAfter <= 2 && technique.pieces[0] === 'q'
        ? `${san}. Hold the king on the edge, and leave it a square so it isn’t stalemate.`
        : `${san}. A waiting move: the box stays at ${squares(move.boxAfter)}, and now the king has to give ground.`;
  }
}
