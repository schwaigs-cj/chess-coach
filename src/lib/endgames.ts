// Endgame drills, played out against the engine at full strength. Each
// position's verdict (won or drawn) is checked by the test suite.

export type Endgame = {
  id: string;
  title: string;
  fen: string;
  /** What the learner (the side to move) must achieve. */
  goal: 'win' | 'draw';
  /** Rating from which the drill is worth doing. */
  from: 0 | 600 | 1000 | 1400;
  lesson: string;
};

export const ENDGAMES: Endgame[] = [
  {
    id: 'two-rooks',
    title: 'Ladder mate with two rooks',
    fen: '8/8/4k3/8/8/8/R7/1R2K3 w - - 0 1',
    goal: 'win',
    from: 0,
    lesson: 'One rook fences the king off, the other checks from the next rank. Repeat until the king runs out of board.',
  },
  {
    id: 'queen-mate',
    title: 'King and queen against king',
    fen: '8/8/8/4k3/8/8/3Q4/4K3 w - - 0 1',
    goal: 'win',
    from: 0,
    lesson: 'Shrink the box with the queen a knight\'s move away from the king, bring your own king up, and watch out for stalemate.',
  },
  {
    id: 'rook-mate',
    title: 'King and rook against king',
    fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1',
    goal: 'win',
    from: 600,
    lesson: 'The rook cuts the king off; your king does the pushing. Give check only when the kings face each other.',
  },
  {
    id: 'pawn-on-sixth',
    title: 'King in front of the pawn',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    goal: 'win',
    from: 600,
    lesson: 'With your king on the sixth rank ahead of its pawn, the win is certain. Step aside to take the opposition, then escort the pawn in.',
  },
  {
    id: 'spare-tempo',
    title: 'Taking the opposition',
    fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1',
    goal: 'win',
    from: 1000,
    lesson: 'The kings face each other and it is your move, which would normally lose the opposition. The pawn move in reserve hands the turn back.',
  },
  {
    id: 'hold-the-pawn',
    title: 'Holding a draw against a pawn',
    fen: '8/4k3/8/4PK2/8/8/8/8 b - - 0 1',
    goal: 'draw',
    from: 1000,
    lesson: 'Stay in front of the pawn. When you have to step back, go straight back, so you can take the opposition when the enemy king advances.',
  },
  {
    id: 'outside-passer',
    title: 'The outside passed pawn',
    fen: '8/5p2/5k2/8/P4P2/5K2/8/8 w - - 0 1',
    goal: 'win',
    from: 1000,
    lesson: 'The far-away pawn is a decoy. While the enemy king goes after it, yours walks over and wins the pawns on the other side.',
  },
  {
    id: 'lucena',
    title: 'Lucena position: building a bridge',
    fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1',
    goal: 'win',
    from: 1400,
    lesson: 'Your king is stuck in front of its pawn. Check the enemy king away, lift the rook to the fourth rank, then walk your king out and block the checks with the rook.',
  },
  {
    id: 'philidor',
    title: 'Philidor position: the third-rank defence',
    fen: '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1',
    goal: 'draw',
    from: 1400,
    lesson: 'Keep your rook on your third rank so the enemy king cannot advance. The moment the pawn steps forward, drop the rook to the far end and check from behind.',
  },
];
