import { Chess, type Square } from 'chess.js';
import { theme } from '../theme';
import { isConcrete, leavesNothingLoose, reasonsFor, sayReasons } from './reasons';
import { applyUci, PIECE_NAME, sanOf, uciOf, VALUE } from './tactics';
import type { AnalysedMove, Motif, MoveClass } from './types';

// Plain-language notes on a move, built from the analysis alone. These are the
// offline coach: always available, no server needed.

export const CLASS_LABEL: Record<MoveClass, string> = {
  best: 'Best move',
  good: 'Good move',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
};

export const CLASS_COLOR: Record<MoveClass, string> = theme.grade;

export const MOTIF_LABEL: Record<Motif, string> = {
  'allowed-mate': 'Walked into checkmate',
  'missed-mate': 'Missed a forced checkmate',
  'hung-piece': 'Left a piece hanging',
  'missed-capture': 'Missed free material',
  'allowed-fork': 'Walked into a fork',
  'missed-fork': 'Missed a fork',
  tactic: 'Missed a tactic',
  positional: 'Positional slip',
};

const nameAt = (fen: string, square: string) => {
  const piece = new Chess(fen).get(square as Square);
  return piece ? `${PIECE_NAME[piece.type]} on ${square}` : null;
};

/** "It develops your knight and attacks their queen on d5." for the engine's move, or null when nothing simple applies. */
export function whyBetter(move: AnalysedMove, mine = true): string | null {
  if (!move.bestUci) return null;
  const said = sayReasons(reasonsFor(move.fenBefore, move.bestUci, mine));
  if (said) return `It ${said.does}.${said.then}`;
  return move.motif === 'hung-piece' && leavesNothingLoose(move.fenBefore, move.bestUci) ? 'It leaves nothing loose to take.' : null;
}

/**
 * What a move lets the other side do, when their reply does something
 * concrete: "your opponent play Bxc6, which wins your knight on c6 for free."
 * Follows "lets".
 */
export function whatItAllows(fenAfter: string, replyUci: string, mine = true): string | null {
  const san = sanOf(fenAfter, replyUci);
  const said = sayReasons(reasonsFor(fenAfter, replyUci, !mine).filter(isConcrete));
  return san && said ? `${mine ? 'your opponent' : 'you'} play ${san}, which ${said.does}.${said.then}` : null;
}

/** In the opening: the move left pieces at home when the better one brought something out. */
function wastesTime(move: AnalysedMove): boolean {
  if (move.phase !== 'opening' || !move.bestUci) return false;
  const useful = (uci: string) =>
    reasonsFor(move.fenBefore, uci).some((r) => ['develop', 'castle', 'center'].includes(r.kind) || isConcrete(r));
  const best = reasonsFor(move.fenBefore, move.bestUci);
  return best.some((r) => r.kind === 'develop' || r.kind === 'castle') && !useful(move.uci) && !move.san.includes('x');
}

/**
 * A capture that is simply taken back: what each side got. Null when the move
 * isn't one, or when it loses material outright.
 */
function evenTrade(move: AnalysedMove, fenAfter: string): boolean {
  const played = applyUci(move.fenBefore, move.uci);
  const reply = move.punishSan && uciOf(fenAfter, move.punishSan);
  if (!played?.move.captured || !reply || reply.slice(2, 4) !== played.move.to) return false;
  return VALUE[played.move.captured] >= VALUE[played.move.promotion ?? played.move.piece];
}

/**
 * The coach's note on a move: what was wrong with it, then what the better
 * move does. `mine` says whether the player being spoken to made the move.
 */
export function explainMove(move: AnalysedMove, mine = true): string {
  const best = move.bestSan && move.bestSan !== move.san ? move.bestSan : null;
  const punish = move.punishSan;
  const own = mine ? 'your' : 'their';
  const said = best && move.bestUci ? sayReasons(reasonsFor(move.fenBefore, move.bestUci, mine)) : null;
  const fenAfter = applyUci(move.fenBefore, move.uci)?.chess.fen() ?? move.fenBefore;

  let motif = move.motif;
  // A capture that is only traded off didn't leave anything hanging.
  if (motif === 'hung-piece' && evenTrade(move, fenAfter)) motif = 'positional';

  let better = '';
  if (best && said) better = ` ${best} was better: it ${said.does}.${said.then}`;
  else if (best && motif === 'hung-piece' && leavesNothingLoose(move.fenBefore, move.bestUci!))
    better = ` ${best} was better: it leaves nothing loose to take.`;
  else if (best) better = ` ${best} was stronger, though its point takes a few moves to show.`;

  switch (motif) {
    case 'allowed-mate':
      return `${move.san} allows a forced checkmate${punish ? `, starting with ${punish}` : ''}.${better}`;
    case 'missed-mate':
      return `There was a forced checkmate here${best ? ` starting with ${best}` : ''}, and ${move.san} lets it slip.`;
    case 'hung-piece': {
      const reply = punish && uciOf(fenAfter, punish);
      const lost = reply && nameAt(fenAfter, reply.slice(2, 4));
      return lost
        ? `${move.san} leaves ${own} ${lost} open to ${punish}, which wins material.${better}`
        : `${move.san} leaves material hanging${punish ? `: ${punish} wins it` : ''}.${better}`;
    }
    case 'missed-capture':
    case 'missed-fork':
      return `${move.san} misses a chance.${better}`;
    case 'allowed-fork':
    case 'tactic':
    case 'positional': {
      const reply = punish && uciOf(fenAfter, punish);
      const allows = reply && whatItAllows(fenAfter, reply, mine);
      if (allows) return `${move.san} lets ${allows}${better}`;
      if (motif === 'allowed-fork') return `${move.san} walks into a double attack${punish ? ` with ${punish}` : ''}.${better}`;
      if (wastesTime(move)) return `${move.san} spends a turn without bringing a piece out.${better}`;
      return better.trim() || `${move.san} makes ${own} position harder to play.`;
    }
  }

  if (move.cls === 'inaccuracy') return better.trim() || `${move.san} is slightly imprecise.`;
  if (move.cls === 'best') {
    const why = sayReasons(reasonsFor(move.fenBefore, move.uci, mine));
    return `${move.san} is the engine's top choice${why ? `: it ${why.does}.${why.then}` : '.'}`;
  }
  return `${move.san} is a solid move.${best ? ` The engine slightly prefers ${best}${said ? `: it ${said.does}.${said.then}` : '.'}` : ''}`;
}
