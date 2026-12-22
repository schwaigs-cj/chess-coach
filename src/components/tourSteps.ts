import { framesOf, type Frame } from '../lib/tour';
import { theme } from '../lib/theme';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type TourStep = { key: string; label: string; title: string; text: string; color: string; frames?: Frame[] };

/** The checkmate a new player gets to play first: the rook to the back rank. */
export const FIRST_WIN = {
  fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
  from: 'd1',
  to: 'd8',
} as const;

export const TOUR: TourStep[] = [
  {
    key: 'win',
    label: 'Welcome to Blunder Buster',
    title: 'Win your first game right now',
    text: 'You’re White, and there’s a checkmate here. Tap the rook, then tap where it should go.',
    color: theme.accent,
  },
  {
    key: 'review',
    label: 'Game review',
    title: 'Replay the moves that cost you',
    text: 'I find the biggest mistakes in your games, and you get to fix each one.',
    color: theme.feature.review,
    frames: framesOf('r1b1r1k1/pp3pp1/1b5p/8/3q4/PB3Q1P/1PP2PP1/R1B2RK1 w - - 0 19', ['Qxf7+']),
  },
  {
    key: 'practice',
    label: 'Lessons and puzzles',
    title: 'Practice what you get wrong',
    text: 'Short lessons from your own mistakes, then fresh puzzles on the same idea.',
    color: theme.feature.puzzles,
    frames: framesOf('r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', ['Nxc7+', 'Kd7', 'Nxa8']),
  },
  {
    key: 'openings',
    label: 'Openings',
    title: 'Know your first moves',
    text: 'Learn an opening one move at a time, then play it from memory.',
    color: theme.feature.openings,
    frames: framesOf(START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']),
  },
  {
    key: 'endgames',
    label: 'Endgames',
    title: 'Finish the games you’re winning',
    text: 'Practice turning a small lead into a win.',
    color: theme.feature.endgames,
    frames: framesOf('6k1/3K4/4P3/8/8/8/8/8 w - - 0 1', ['e7', 'Kf7', 'e8=Q+']),
  },
  {
    key: 'play',
    label: 'Play the bot',
    title: 'Try it out with no pressure',
    text: 'Play at any level and speed.',
    color: theme.feature.play,
    frames: framesOf(START, ['d4', 'd5', 'Bf4', 'Nf6', 'e3']),
  },
  {
    key: 'plan',
    label: 'Your plan',
    title: 'Ready for liftoff',
    text: 'Link your account and I’ll build a study plan from your real games.',
    color: theme.accent,
  },
];
