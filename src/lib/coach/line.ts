import { Chess, type Color, type Move } from 'chess.js';
import type { Engine } from '../engine';
import { gainOn, reasonsFor, sayReasons } from '../analysis/reasons';
import { describeGain, parseUci, VALUE } from '../analysis/tactics';
import type { AnalysedMove } from '../analysis/types';
import { betterMoveLine, toSpeech, type CoachLine } from './script';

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
  promotion?: Move['promotion'];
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
    promotion: move.promotion,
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

const VALUES: Record<string, number> = { ...VALUE, k: 0 };

/** Material balance in pawns, from one side's point of view. */
export function balance(fen: string, color: Color) {
  let total = 0;
  for (const p of new Chess(fen).board().flat()) if (p) total += (p.color === color ? 1 : -1) * VALUES[p.type];
  return total;
}

/** How many moves of the better line to show: the move, two replies, and what follows each. */
export const BETTER_LENGTH = 5;

/**
 * One coach line for a step of "why the better move works": the move, the
 * likely replies, and what each of the player's moves does. The last step
 * sums up what the line gained.
 */
export function betterStepLine(steps: LineStep[], index: number, done: boolean, move: AnalysedMove, userColor: Color): CoachLine {
  const step = steps[index];
  const mover = move.color;
  const mine = step.color === userColor;
  if (index === 0) return betterMoveLine(move, userColor);
  const fenBefore = steps[index - 1].fenAfter;
  const parts: string[] = [];
  if (step.mate) parts.push(`${mine ? 'You play' : 'Your opponent plays'} ${step.san}. Checkmate.`);
  else {
    const said = sayReasons(reasonsFor(fenBefore, step.from + step.to + (step.promotion ?? ''), mine));
    const who =
      step.color === mover
        ? `Then ${mine ? 'you play' : 'your opponent plays'} ${step.san}`
        : `${mine ? 'Your' : 'Your opponent’s'} best reply is ${step.san}`;
    parts.push(said ? `${who}. It ${said.does}.${said.then}` : `${who}.`);
  }
  if (done && index === steps.length - 1 && !step.mate) {
    const owner = move.color === userColor ? 'your' : 'their';
    // Only add up material once the captures have stopped, so half a trade isn't called a win.
    const settled = !hasCapture(step.fenAfter);
    const gain = balance(step.fenAfter, mover) - balance(move.fenBefore, mover);
    if (settled && gain > 0) parts.push(`This line wins ${describeGain(gain)}.`);
    parts.push(
      `That keeps ${owner} winning chances near ${Math.round(move.winBefore)}%, instead of ${Math.round(move.winAfter)}% after ${move.san}.`,
    );
  }
  const text = parts.join(' ');
  return { text, speech: toSpeech(text), tone: step.color === mover ? 'praise' : 'neutral' };
}

/** The most the side to move can win with one capture, in pawns. */
export function bestCapture(fen: string) {
  const chess = new Chess(fen);
  return Math.max(0, ...chess.moves({ verbose: true }).map((m) => (m.captured ? gainOn(chess, m.to) : 0)));
}

/** Whether the side to move has a capture that wins something. */
const hasCapture = (fen: string) => bestCapture(fen) > 0;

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
