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

export const CLASS_COLOR: Record<MoveClass, string> = {
  best: '#81b64c',
  good: '#95b776',
  inaccuracy: '#f0c15c',
  mistake: '#e6912c',
  blunder: '#e0604f',
};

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

export function explainMove(move: AnalysedMove): string {
  const best = move.bestSan && move.bestSan !== move.san ? move.bestSan : null;
  const punish = move.punishSan;
  const better = best ? ` ${best} was better.` : '';

  switch (move.motif) {
    case 'allowed-mate':
      return `${move.san} allows a forced checkmate${punish ? `, starting with ${punish}` : ''}.${better}`;
    case 'missed-mate':
      return `There was a forced checkmate here${best ? ` starting with ${best}` : ''}, and ${move.san} lets it slip.`;
    case 'hung-piece':
      return `${move.san} leaves material hanging${punish ? `: ${punish} wins it` : ''}.${better}`;
    case 'missed-capture':
      return `${best ?? 'A capture'} would have won material for free. ${move.san} passes it up.`;
    case 'allowed-fork':
      return `${move.san} walks into a fork${punish ? ` with ${punish}` : ''}.${better}`;
    case 'missed-fork':
      return `${best ?? 'A fork'} attacks two pieces at once. ${move.san} misses it.`;
    case 'tactic':
      return `${move.san} loses ground to a tactic${punish ? ` beginning with ${punish}` : ''}.${better}`;
    case 'positional':
      return `${move.san} gives ground without an immediate tactic.${better}`;
  }

  if (move.cls === 'inaccuracy') return `${move.san} is slightly imprecise.${better}`;
  if (move.cls === 'best') return `${move.san} is the engine's top choice.`;
  return `${move.san} is a solid move.${best ? ` The engine slightly prefers ${best}.` : ''}`;
}
