import type { Color } from 'chess.js';
import { explainMove, whyBetter } from '../analysis/explain';
import { explainLabel, LABEL_INFO, type MoveLabel } from '../analysis/labels';
import type { AnalysedMove } from '../analysis/types';

// What the review coach says about each move. Every sentence comes from the
// stored engine analysis (grade, label, motif, best move, punishing reply and
// winning chances), never from guesswork, so the spoken coach and the text
// beside the board always say the same, checkable thing.

export type CoachLine = {
  /** Shown beside the board. Moves are written in normal notation (Nf3). */
  text: string;
  /** The same words for the speech engine, with moves spelled out (knight f3). */
  speech: string;
  tone: 'praise' | 'neutral' | 'warn';
};

/** Labels worth stopping at when jumping through a game's key moments. */
export const KEY_LABELS = new Set<MoveLabel>(['brilliant', 'great', 'mistake', 'miss', 'blunder']);

/** A change in winning chances smaller than this isn't worth saying out loud. */
const SWING_WORTH_SAYING = 5;

const PIECE_NAME: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight' };

/** One move in spoken form: "Nxe5+" → "knight takes e5, check". */
export function speakSan(san: string): string {
  const check = san.endsWith('#') ? ', checkmate' : san.endsWith('+') ? ', check' : '';
  const core = san.replace(/[+#!?]+$/, '');
  if (core === 'O-O') return `castles kingside${check}`;
  if (core === 'O-O-O') return `castles queenside${check}`;
  const m = /^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([QRBN]))?$/.exec(core);
  if (!m) return san;
  const [, piece, from, takes, to, promo] = m;
  const words: string[] = [];
  if (piece) words.push(PIECE_NAME[piece]);
  if (from) words.push(from);
  if (takes) words.push('takes');
  words.push(to);
  if (promo) words.push(`promotes to a ${PIECE_NAME[promo]}`);
  return words.join(' ') + check;
}

const SAN_IN_TEXT = /\b(O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)([+#]?)/g;

/** Turns every move written in a sentence into words, for the speech engine. */
export function toSpeech(text: string): string {
  return text
    .replace(SAN_IN_TEXT, (_, core: string, mark: string) => speakSan(core + mark))
    .replace(/(\d+)%/g, '$1 percent')
    .replace(/…/g, '');
}

const pct = (n: number) => `${Math.round(n)}%`;

/** A coach line for one move of the game, from the player's point of view. */
export function coachLine(move: AnalysedMove, label: MoveLabel, userColor: Color): CoachLine {
  const mine = move.color === userColor;
  const info = LABEL_INFO[label];
  const who = mine ? 'You played' : 'Your opponent played';
  const parts = [`${who} ${move.san}. ${info.name}.`];

  // The engine's own reasoning for this move, as the review panel shows it.
  // ("great" is worded for the player's own move, so the opponent's gets its own.)
  parts.push(
    label === 'great' && !mine
      ? `${move.san} is the move that punishes the mistake just before it.`
      : (explainLabel(label, move) ?? explainMove(move, mine)),
  );

  // How much the move changed the game, always from the player's side.
  const before = mine ? move.winBefore : 100 - move.winBefore;
  const after = mine ? move.winAfter : 100 - move.winAfter;
  if (Math.abs(after - before) >= SWING_WORTH_SAYING) {
    parts.push(`Your winning chances went from ${pct(before)} to ${pct(after)}.`);
  }

  if (!mine && (label === 'mistake' || label === 'blunder' || label === 'miss') && move.bestSan) {
    // Their slip is the player's chance; the next move shows whether it was taken.
    parts.push('Look for a way to punish it.');
  }

  const text = parts.join(' ');
  const tone: CoachLine['tone'] =
    label === 'mistake' || label === 'miss' || label === 'blunder'
      ? mine
        ? 'warn'
        : 'praise'
      : label === 'brilliant' || label === 'great' || label === 'best'
        ? mine
          ? 'praise'
          : 'neutral'
        : 'neutral';
  return { text, speech: toSpeech(text), tone };
}

/** What the better move does, for when it is shown on the board instead of the move played. */
export function betterMoveLine(move: AnalysedMove, userColor: Color): CoachLine {
  const mine = move.color === userColor;
  const why = whyBetter(move, mine) ?? 'Its point takes a few moves to show. Step through to see it.';
  const text = `${move.bestSan} was better than ${move.san}. ${why}`;
  return { text, speech: toSpeech(text), tone: 'praise' };
}

/** The opening line, before the first move: what to expect, from the real tally. */
export function introLine(moves: AnalysedMove[], labels: MoveLabel[], userColor: Color): CoachLine {
  const keys = keyMoments(moves, labels).length;
  const slips = moves.filter((m, i) => m.color === userColor && ['mistake', 'miss', 'blunder'].includes(labels[i]));
  const highlights = moves.filter((m, i) => m.color === userColor && (labels[i] === 'brilliant' || labels[i] === 'great'));
  const parts = ["Let's review this game together."];
  if (keys === 0) parts.push('There were no big turning points, so step through at your own pace.');
  else {
    const bits: string[] = [];
    if (highlights.length) bits.push(`${highlights.length} standout ${highlights.length === 1 ? 'move' : 'moves'}`);
    if (slips.length) bits.push(`${slips.length} ${slips.length === 1 ? 'moment' : 'moments'} where you lost ground`);
    if (bits.length) parts.push(`You had ${bits.join(' and ')}.`);
    parts.push(`Tap Next key moment to jump to the ${keys === 1 ? 'one' : 'first'} worth a closer look.`);
  }
  const text = parts.join(' ');
  return { text, speech: toSpeech(text), tone: 'neutral' };
}

/** Plies (0-based move indexes) worth stopping at, in game order. */
export function keyMoments(moves: Pick<AnalysedMove, 'ply'>[], labels: MoveLabel[]): number[] {
  return moves.filter((_, i) => KEY_LABELS.has(labels[i])).map((m) => m.ply);
}

/** The board position (`ply` = moves played) of the next or previous key moment, if any. */
export function stepKeyMoment(keys: number[], ply: number, direction: 1 | -1): number | undefined {
  // A key move at index k is shown on the board after k + 1 moves.
  const positions = keys.map((k) => k + 1);
  return direction === 1 ? positions.find((p) => p > ply) : [...positions].reverse().find((p) => p < ply);
}

/** Whether the player can retry this move: their own slip with a known better move. */
export function canRetry(move: AnalysedMove | undefined, label: MoveLabel | undefined, userColor: Color) {
  return (
    !!move &&
    move.color === userColor &&
    (label === 'mistake' || label === 'miss' || label === 'blunder') &&
    !!move.bestUci &&
    move.bestUci !== move.uci
  );
}

/** Feedback when a retry repeats the game move: what it cost, without giving the answer away. */
export function gameMoveAgain(move: AnalysedMove): string {
  const reply = move.punishSan ? ` ${move.punishSan} is the reply that punishes it.` : '';
  return `That's the move from your game. It took your winning chances from ${pct(move.winBefore)} to ${pct(
    move.winAfter,
  )}.${reply} Try something else.`;
}
