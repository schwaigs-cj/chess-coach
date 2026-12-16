import type { Color } from 'chess.js';
import type { GameResult } from '../placement';

export type Source = 'chesscom' | 'lichess';

export const SOURCE_NAME: Record<Source, string> = { chesscom: 'Chess.com', lichess: 'Lichess' };

/** A game from either site, in one common shape. */
export type ImportedGame = {
  /** `${source}-${externalId}`; safe to use in a URL. */
  id: string;
  source: Source;
  url: string;
  pgn: string;
  /** Milliseconds since the epoch. */
  playedAt: number;
  userColor: Color;
  result: GameResult;
  /** bullet, blitz, rapid, daily, classical… as the site names it. */
  timeClass: string;
  opponent: string;
  userRating?: number;
  opponentRating?: number;
  opening?: string;
  eco?: string;
};

/** Current rating per time class, e.g. { rapid: 1420, blitz: 1310 }. */
export type Ratings = Record<string, number>;

export type LinkedAccount = {
  source: Source;
  username: string;
  ratings: Ratings;
  lastSyncedAt: number;
  gameCount: number;
};

export class AccountNotFound extends Error {
  constructor(source: Source, username: string) {
    super(`No ${SOURCE_NAME[source]} account called "${username}".`);
  }
}

export type Progress = (message: string) => void;
