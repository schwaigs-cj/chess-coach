import AsyncStorage from '@react-native-async-storage/async-storage';
import { Chess } from 'chess.js';

// The first-login tour: whether it has been seen, and the moves its boards play.

export const TOUR_KEY = 'tour.v1';

/** Read as seen when storage fails, so nobody is stuck in the tour. */
export const tourSeen = () =>
  AsyncStorage.getItem(TOUR_KEY).then(
    (v) => v !== null,
    () => true,
  );
export const markTourSeen = () => AsyncStorage.setItem(TOUR_KEY, '1').catch(() => {});

export type Frame = { fen: string; lastMove?: { from: string; to: string } };

/** Every position of a short line, for a board that plays it by itself. */
export function framesOf(fen: string, moves: string[]): Frame[] {
  const chess = new Chess(fen);
  return [
    { fen },
    ...moves.map((san) => {
      const { from, to } = chess.move(san);
      return { fen: chess.fen(), lastMove: { from, to } };
    }),
  ];
}
