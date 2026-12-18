import { Chess } from 'chess.js';
import type { Evaluation } from '../engine/types';
import { winPercentFor } from '../analysis/math';
import { applyUci, isFork, materialWonBy } from '../analysis/tactics';
import { captureOf, exchangeOf, exchangeText, forkTargets, PIECE_NAME, type Lesson, type UciMove } from './lesson';

// Judges one try at a lesson position. The rule that matters: a move is only
// called worse when the engine says so, and the reason given is one the app
// checked on the board. A different move that keeps the position about as
// good is welcomed, not marked wrong.

/** A different move still counts if it keeps within this many points of winning chances. */
export const TOLERANCE = 5;

export type AttemptKind = 'best' | 'alternative' | 'game-move' | 'worse';

export type Attempt = {
  kind: AttemptKind;
  move: UciMove;
  /** Feedback, one or two sentences. */
  message: string;
  /** The reply that shows what's wrong with a worse move, for an arrow on the board. */
  reply?: UciMove;
  /** Winning chances after the try, when the engine was asked. */
  win?: number;
};

export type Evaluate = (fen: string) => Promise<Evaluation>;

/** Same move, allowing for the board's default queen promotion. */
const sameMove = (a: string, b: string) => a === b || (a.slice(0, 4) === b.slice(0, 4) && (a.length === 4 || b.length === 4));

export async function judgeAttempt(lesson: Lesson, uci: string, evaluate: Evaluate): Promise<Attempt | null> {
  const played = applyUci(lesson.fen, uci);
  if (!played) return null;
  const move: UciMove = { uci: played.move.lan, san: played.move.san };
  const after = played.chess;

  if (sameMove(uci, lesson.best.uci)) return { kind: 'best', move: lesson.best, message: `${lesson.best.san}. That’s it.` };
  if (after.isCheckmate()) return { kind: 'best', move, message: `${move.san} is checkmate. That’s it.` };

  if (sameMove(uci, lesson.played.uci)) {
    return {
      kind: 'game-move',
      move,
      reply: lesson.punish,
      win: lesson.winAfter,
      message: `That’s the move from your game.${lesson.punish ? ` ${lesson.punish.san} is the answer to it.` : ''} Try something else.`,
    };
  }

  const verdict = await evaluate(after.fen());
  const win = after.isGameOver()
    ? 50
    : winPercentFor(lesson.color, { cp: verdict.scoreCp, mate: verdict.mateIn });
  const loss = lesson.winBefore - win;

  if (loss < TOLERANCE) {
    return {
      kind: 'alternative',
      move,
      win,
      message: `${move.san} works too: it keeps your position about as good. This lesson is about ${lesson.best.san}, though. Can you find it?`,
    };
  }

  const replyUci = verdict.bestMove
    ? verdict.bestMove.from + verdict.bestMove.to + (verdict.bestMove.promotion ?? '')
    : undefined;
  const replyMove = replyUci ? applyUci(after.fen(), replyUci) : null;
  const reply = replyMove ? { uci: replyUci!, san: replyMove.move.san } : undefined;

  const mated = verdict.mateIn !== undefined && (lesson.color === 'w' ? verdict.mateIn < 0 : verdict.mateIn > 0);
  return { kind: 'worse', move, win, reply, message: worseReason(lesson, move, after, win, loss, reply, mated ? Math.abs(verdict.mateIn!) : undefined) };
}

function worseReason(lesson: Lesson, move: UciMove, after: Chess, win: number, loss: number, reply?: UciMove, mateIn?: number) {
  if (mateIn) return `That allows a forced checkmate in ${mateIn}${reply ? `, starting with ${reply.san}` : ''}. Try again.`;
  const numbers = `about ${Math.round(win)}% winning chances instead of ${Math.round(lesson.winBefore)}%`;
  // A capture answered by a recapture is a trade: say what changed hands, not just the last capture.
  const ex = reply && exchangeOf(lesson.fen, move.uci, reply.uci);
  if (ex) {
    const trade = `${move.san} ${exchangeText(reply!.san, ex)}`;
    return ex.net < 0 ? `${trade} Try again.` : `${trade} The engine still rates the position lower afterwards (${numbers}). Try again.`;
  }
  if (reply) {
    const fen = after.fen();
    const next = applyUci(fen, reply.uci);
    if (next?.chess.isCheckmate()) return `${reply.san} would be checkmate. Try again.`;
    const taken = captureOf(fen, reply.uci);
    if (taken && materialWonBy(fen, reply.uci) >= 2)
      return `That leaves your ${PIECE_NAME[taken.type]} on ${taken.square} loose: ${reply.san} wins it. Try again.`;
    if (isFork(fen, reply.uci)) {
      const hit = forkTargets(fen, reply.uci);
      if (hit.length >= 2)
        return `${reply.san} would hit your ${PIECE_NAME[hit[0].type]} and ${PIECE_NAME[hit[1].type]} at once. Try again.`;
    }
  }
  if (loss < 10) return `Playable, but it gives back some of your edge (about ${Math.round(win)}% winning chances instead of ${Math.round(lesson.winBefore)}%). There’s a stronger move.`;
  return `The engine rates that lower: about ${Math.round(win)}% winning chances instead of ${Math.round(lesson.winBefore)}%${reply ? `, with ${reply.san} as the reply` : ''}. Try again.`;
}
