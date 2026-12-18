import { Chess, type Color, type Move } from 'chess.js';
import type { Engine } from '../engine';
import { parseUci } from '../analysis/tactics';
import { toSpeech, type CoachLine } from './script';

// "What happens next": the engine's own continuation after a move, played out
// on the board one step at a time, with a short coach line per step. The
// first reply is the one the stored analysis already found; the rest come
// from asking the engine for its best move in each following position. The
// step lines only state what chess.js can verify (what was captured, check,
// checkmate), so nothing is made up.

export type LineStep = {
  san: string;
  from: string;
  to: string;
  color: Color;
  fenAfter: string;
  captured?: Move['captured'];
  check: boolean;
  mate: boolean;
};

const NAME: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/** How many moves of the continuation to show. Short enough to follow by ear. */
export const LINE_LENGTH = 4;

function toStep(move: Move, fenAfter: string, chess: Chess): LineStep {
  return {
    san: move.san,
    from: move.from,
    to: move.to,
    color: move.color,
    fenAfter,
    captured: move.captured,
    check: chess.isCheck(),
    mate: chess.isCheckmate(),
  };
}

/**
 * The engine's continuation from `fen`, starting with `firstUci` (the reply
 * the analysis already found). Stops early at the end of the game, or if the
 * engine has nothing to add.
 */
export async function engineLine(
  engine: Engine,
  fen: string,
  firstUci: string,
  length = LINE_LENGTH,
  /** Called with the steps so far after each one, so the board can start at once. */
  onStep?: (steps: LineStep[]) => void,
) {
  const chess = new Chess(fen);
  const steps: LineStep[] = [];
  let next: string | undefined = firstUci;
  while (next && steps.length < length) {
    let move: Move;
    try {
      move = chess.move(parseUci(next));
    } catch {
      break;
    }
    steps.push(toStep(move, chess.fen(), chess));
    onStep?.([...steps]);
    if (chess.isGameOver() || steps.length >= length) break;
    const best = await engine.bestMove(chess.fen(), { depth: 12 });
    next = best ? best.from + best.to + (best.promotion ?? '') : undefined;
  }
  return steps;
}

/** One coach sentence for a step of the line, from the player's point of view. */
export function stepLine(step: LineStep, userColor: Color, index: number, total: number, winAfter: number): CoachLine {
  const who = step.color === userColor ? 'You' : 'Your opponent';
  const verb = step.color === userColor ? 'play' : 'plays';
  let text = `${index === 0 ? '' : 'Then '}${index === 0 ? who : who.toLowerCase()} ${verb} ${step.san}`;
  if (index === 0 && step.color !== userColor) text = `Your opponent's best reply is ${step.san}`;
  if (step.captured) text += `, taking the ${NAME[step.captured]}`;
  text += step.mate ? '. Checkmate.' : step.check ? ', with check.' : '.';
  if (index === total - 1 && !step.mate) {
    text += ` That's why the engine gives you about ${Math.round(winAfter)}% here.`;
  }
  const tone: CoachLine['tone'] = step.color === userColor ? 'neutral' : 'warn';
  return { text, speech: toSpeech(text), tone };
}
