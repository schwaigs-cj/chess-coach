import type { Band } from './level';
import type { LeakKey, Profile } from './profile';

// What the coach says about each leak, and which kind of training answers it.
// This is the built-in coach: it works offline and costs nothing per user.

export type Category = 'tactics' | 'play' | 'endgames' | 'openings' | 'strategy';

export const CATEGORY_LABEL: Record<Category, string> = {
  tactics: 'Tactics',
  play: 'Play and review',
  endgames: 'Endgames',
  openings: 'Openings',
  strategy: 'Strategy',
};

type LeakInfo = {
  title: string;
  /** Short diagnosis. */
  what: string;
  /** What to do about it. */
  fix: string;
  category: Category;
  /** Lichess puzzle theme that drills the same pattern. */
  theme?: string;
};

export const LEAK_INFO: Record<LeakKey, LeakInfo> = {
  'hung-piece': {
    title: 'Leaving pieces hanging',
    what: 'You move, and a piece can simply be taken.',
    fix: 'Before every move, ask what your opponent can capture next. Drill hanging-piece puzzles until the check is automatic.',
    category: 'tactics',
    theme: 'hangingPiece',
  },
  'missed-capture': {
    title: 'Missing free material',
    what: 'Your opponent left something undefended and you played elsewhere.',
    fix: 'Scan every enemy piece for defenders before choosing a move. Captures and checks first, plans second.',
    category: 'tactics',
    theme: 'hangingPiece',
  },
  'allowed-fork': {
    title: 'Walking into forks',
    what: 'One enemy move ends up attacking two of your pieces.',
    fix: 'Watch for squares where a knight or pawn would hit two pieces at once, and keep loose pieces to a minimum.',
    category: 'tactics',
    theme: 'fork',
  },
  'missed-fork': {
    title: 'Missing forks',
    what: 'A double attack was available and went unplayed.',
    fix: 'Fork puzzles train the pattern fastest; look for two undefended targets on the same knight or pawn jump.',
    category: 'tactics',
    theme: 'fork',
  },
  'allowed-mate': {
    title: 'Walking into checkmate',
    what: 'A move let your opponent force mate.',
    fix: 'Check your king first: every enemy check, every open line toward it. Short mate puzzles sharpen this.',
    category: 'tactics',
    theme: 'mateIn2',
  },
  'missed-mate': {
    title: 'Missing checkmates',
    what: 'You had a forced mate and played something else.',
    fix: 'When the enemy king is short of squares, look at every check before anything else.',
    category: 'tactics',
    theme: 'mateIn2',
  },
  tactic: {
    title: 'Missed tactics',
    what: 'Combinations two or more moves deep are getting past you.',
    fix: 'Solve harder puzzles slowly and write down the full line before moving. Accuracy matters more than speed.',
    category: 'tactics',
    theme: 'mix',
  },
  positional: {
    title: 'Positional slips',
    what: 'Ground lost without a tactic: passive pieces, bad trades, weakened squares.',
    fix: 'After each game, find the move where your position started to drift and name the plan you should have followed.',
    category: 'strategy',
  },
  'time-trouble': {
    title: 'Blunders in time trouble',
    what: 'Your worst moves come with almost no time left.',
    fix: 'Spend less on early, obvious moves and aim to reach move 20 with half your time. A time control with increment helps too.',
    category: 'play',
  },
  rushed: {
    title: 'Moving too fast',
    what: 'Big mistakes are played in under three seconds with plenty of time on the clock.',
    fix: 'Sit on your hands at every capture, check and threat. If the position just changed, your plan might have too.',
    category: 'play',
  },
};

/** Default share of training time per category for each band (sums to 100). */
export const BAND_SPLIT: Record<Band, Record<Category, number>> = {
  under600: { tactics: 50, play: 50, endgames: 0, openings: 0, strategy: 0 },
  '600-1000': { tactics: 45, play: 30, endgames: 15, openings: 0, strategy: 10 },
  '1000-1400': { tactics: 35, play: 30, endgames: 15, openings: 10, strategy: 10 },
  '1400-1800': { tactics: 20, play: 35, endgames: 15, openings: 15, strategy: 15 },
  '1800plus': { tactics: 25, play: 30, endgames: 15, openings: 10, strategy: 20 },
};

/** What each band should leave alone, straight from the strategy document. */
export const BAND_SKIP: Record<Band, string> = {
  under600: 'Skip opening memorisation and bullet. Don’t worry about the rating number yet.',
  '600-1000': 'Skip bullet, and don’t review openings beyond fixing what just went wrong.',
  '1000-1400': 'Skip memorising long variations and offbeat defences for now.',
  '1400-1800': 'Stick to one book or course per area, and cap your blitz.',
  '1800plus': 'Timed puzzle rushes and bullet aren’t training at this level.',
};

/**
 * Weekly time split: the band's default, pulled toward whatever the player's
 * own games say is costing the most. Returns whole percentages summing to 100.
 */
export function weeklySplit(band: Band, profile: Profile | null): Record<Category, number> {
  const split = { ...BAND_SPLIT[band] };
  if (profile) {
    // Each of the top three leaks moves up to 10 points toward its category,
    // scaled by how much of the damage it explains.
    for (const leak of profile.leaks.slice(0, 3)) {
      const category = LEAK_INFO[leak.key].category;
      split[category] += Math.round(10 * Math.min(1, leak.share * 2));
    }
    if (profile.openings[0] && profile.openings[0].winAfterOpening < 42) split.openings += 5;
    if (profile.endgames.games >= 5 && profile.endgames.score < 40) split.endgames += 5;
    if (profile.conversion.chances >= 5 && profile.conversion.converted / profile.conversion.chances < 0.7)
      split.endgames += 5;
  }
  const total = Object.values(split).reduce((a, b) => a + b, 0);
  const keys = Object.keys(split) as Category[];
  const scaled = Object.fromEntries(keys.map((k) => [k, Math.round((split[k] / total) * 100)])) as Record<
    Category,
    number
  >;
  // Put any rounding remainder on the largest share.
  const drift = 100 - keys.reduce((sum, k) => sum + scaled[k], 0);
  const largest = keys.reduce((a, b) => (scaled[a] >= scaled[b] ? a : b));
  scaled[largest] += drift;
  return scaled;
}

/** A few sentences summing the profile up, for the top of the insights screen. */
export function summarise(profile: Profile, band: Band | null): string {
  const top = profile.leaks[0];
  const lines: string[] = [];
  lines.push(
    `Across ${profile.games} analysed games you average ${profile.accuracy.toFixed(0)}% accuracy with ` +
      `${profile.blundersPerGame.toFixed(1)} blunders a game.`,
  );
  if (top) {
    const info = LEAK_INFO[top.key];
    lines.push(
      `Your most expensive habit is ${info.title.toLowerCase()}: it accounts for about ` +
        `${Math.round(top.share * 100)}% of the ground you give away.`,
    );
  }
  const phases = (['opening', 'middlegame', 'endgame'] as const).filter((p) => profile.phases[p].moves >= 20);
  if (phases.length >= 2) {
    const weakest = phases.reduce((a, b) => (profile.phases[a].accuracy <= profile.phases[b].accuracy ? a : b));
    lines.push(`Your weakest phase is the ${weakest} (${profile.phases[weakest].accuracy.toFixed(0)}% accuracy).`);
  }
  const { chances, converted } = profile.conversion;
  if (chances >= 5) {
    lines.push(`You win ${Math.round((converted / chances) * 100)}% of the games in which you get a winning position.`);
  }
  if (band) lines.push(BAND_SKIP[band]);
  return lines.join(' ');
}
