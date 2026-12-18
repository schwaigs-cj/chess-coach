import type { GameAnalysis } from '../analysis/types';
import { ENDGAMES } from '../endgames';
import type { ImportedGame } from '../import/types';
import { linesFor, OPENINGS } from '../openings/library';
import type { Deck } from '../train/srs';
import { CATEGORY_LABEL, LEAK_INFO, weeklySplit, type Category } from './advice';
import type { Level } from './level';
import type { Profile } from './profile';

// The study plan: how much of the week goes to each kind of training, and the
// concrete next thing to do in each.

export type Task = {
  category: Category;
  title: string;
  detail: string;
  /** Where the task happens in the app. */
  href: string;
  /** Minutes per week the plan gives this category, and minutes done so far. */
  target: number;
  done: number;
};

export type Plan = {
  split: Record<Category, number>;
  tasks: Task[];
  /** The tasks furthest behind, for today's session. */
  today: Task[];
  /** Minutes to aim for today. */
  todayMinutes: number;
};

type Inputs = {
  level: Level | null;
  profile: Profile | null;
  games: ImportedGame[];
  analyses: Map<string, GameAnalysis>;
  deck: Deck;
  done: Record<Category, number>;
  weeklyMinutes: number;
  now?: number;
};

/** Without a rating yet, plan as for an improving beginner. */
export const DEFAULT_BAND = '600-1000' as const;

export function buildPlan({ level, profile, games, analyses, deck, done, weeklyMinutes, now = Date.now() }: Inputs): Plan {
  const band = level?.band ?? DEFAULT_BAND;
  const rating = level?.rating ?? 800;
  const split = weeklySplit(band, profile);
  const fresh = (id: string) => !deck[id] || deck[id].due <= now;

  const topTactic = profile?.leaks.find((l) => LEAK_INFO[l.key].category === 'tactics');
  const topHabit = profile?.leaks.find((l) => LEAK_INFO[l.key].category === 'play');

  // The hardest drill within reach comes first; easier ones are likely known already.
  const byDifficulty = [...ENDGAMES].sort((a, b) => b.from - a.from);
  const nextEndgame =
    byDifficulty.find((e) => e.from <= rating && fresh(`e:${e.id}`)) ?? ENDGAMES.find((e) => fresh(`e:${e.id}`));

  const personalLines = (profile?.openings ?? []).flatMap((o) => linesFor(o.name, o.color));
  const nextLine =
    personalLines.find((l) => fresh(`o:${l.id}`)) ?? OPENINGS.find((l) => l.from <= rating && fresh(`o:${l.id}`));

  // The most recent loss that has been analysed is the best game to review.
  const toReview = games.find((g) => g.result === 'loss' && analyses.has(g.id)) ?? games.find((g) => analyses.has(g.id));

  const describe: Record<Category, Omit<Task, 'category' | 'target' | 'done'>> = {
    tactics: topTactic
      ? {
          title: `Fix: ${LEAK_INFO[topTactic.key].title.toLowerCase()}`,
          detail: `It happened ${topTactic.count} times in your games. Turn the costliest ones into short lessons, then drill fresh puzzles on the same pattern.`,
          href: `/train/lessons?leak=${topTactic.key}`,
        }
      : {
          title: 'Solve puzzles',
          detail: 'Slowly and for accuracy: decide on the whole line before you touch a piece.',
          href: '/train/puzzles',
        },
    play: {
      title: 'Play a slow game',
      detail: topHabit
        ? `10 minutes or longer. Your games show a habit to work on: ${LEAK_INFO[topHabit.key].title.toLowerCase()}.`
        : '10 minutes or longer, so there is time to think. One focused game beats five rushed ones.',
      href: '/play',
    },
    strategy: toReview
      ? {
          title: `Review your game against ${toReview.opponent}`,
          detail: 'Go through every flagged move and say out loud why the better move is better.',
          href: `/game/${toReview.id}`,
        }
      : {
          title: 'Review a game',
          detail: 'Link an account and analyse your games, then go through one move by move.',
          href: '/games',
        },
    endgames: nextEndgame
      ? {
          title: `Endgame: ${nextEndgame.title.toLowerCase()}`,
          detail: 'Play it out against the engine until you can do it without thinking.',
          href: `/train/endgame/${nextEndgame.id}`,
        }
      : { title: 'Endgame drills', detail: 'Every drill is done for now. They return for review.', href: '/train/endgames' },
    openings: nextLine
      ? {
          title: `Opening: ${nextLine.name}`,
          detail: 'Learn the line with the arrows on, then play it from memory.',
          href: `/train/opening/${nextLine.id}`,
        }
      : { title: 'Opening review', detail: 'Every line is learned for now. They return for review.', href: '/train/openings' },
  };

  const tasks: Task[] = (Object.keys(split) as Category[])
    .filter((category) => split[category] > 0)
    .map((category) => ({
      category,
      ...describe[category],
      target: Math.round((weeklyMinutes * split[category]) / 100),
      done: Math.round(done[category] ?? 0),
    }))
    .sort((a, b) => b.target - a.target);

  // Today: the categories furthest behind their weekly share.
  const today = [...tasks]
    .filter((t) => t.done < t.target)
    .sort((a, b) => a.done / a.target - b.done / b.target)
    .slice(0, 3);

  return { split, tasks, today, todayMinutes: Math.round(weeklyMinutes / 7 / 5) * 5 };
}

export { CATEGORY_LABEL };
