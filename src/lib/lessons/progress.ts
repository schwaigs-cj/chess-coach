import AsyncStorage from '@react-native-async-storage/async-storage';
import { queue, type Deck } from '../train/srs';
import { POINTS, type Lesson } from './lesson';

// How far you've got with each lesson. Scheduling for practice lives in the
// shared spaced-repetition deck (same ids as the "Your mistakes" puzzles), so
// a position you already drilled there keeps its history here.

export type LessonRecord = {
  /** When you first finished the guided walk-through. */
  learnedAt?: number;
  /** Practice runs finished, and how many had no wrong try or hint. */
  practiced: number;
  perfect: number;
};
export type LessonProgress = Record<string, LessonRecord>;

/** new → learned (walk-through done) → practising (tried from memory) → mastered. */
export type Stage = 'new' | 'learned' | 'practising' | 'mastered';

const KEY = 'lessons.v1';

/** A card this far apart means two clean recalls in a row, spaced over days. */
const MASTERED_DAYS = 3;
/** Practice runs per session. */
export const PRACTICE_SET = 5;
/** Lessons to learn before mixed review opens. */
export const REVIEW_UNLOCK = 3;

export async function loadProgress(): Promise<LessonProgress> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as LessonProgress) : {};
}

async function update(id: string, change: (r: LessonRecord) => LessonRecord) {
  const all = await loadProgress();
  all[id] = change(all[id] ?? { practiced: 0, perfect: 0 });
  await AsyncStorage.setItem(KEY, JSON.stringify(all));
  return all;
}

export const markLearned = (id: string, now = Date.now()) =>
  update(id, (r) => ({ ...r, learnedAt: r.learnedAt ?? now }));

export const markPracticed = (id: string, clean: boolean) =>
  update(id, (r) => ({ ...r, practiced: r.practiced + 1, perfect: r.perfect + (clean ? 1 : 0) }));

export const clearProgress = () => AsyncStorage.removeItem(KEY);

export function stageOf(id: string, progress: LessonProgress, deck: Deck): Stage {
  const card = deck[id];
  if (card && card.intervalDays >= MASTERED_DAYS) return 'mastered';
  if (card || progress[id]?.practiced) return 'practising';
  if (progress[id]?.learnedAt) return 'learned';
  return 'new';
}

export type Summary = {
  total: number;
  /** Lessons opened past "new". */
  discovered: number;
  mastered: number;
  /** Learned lessons waiting for practice now. */
  due: number;
  perfect: number;
  points: number;
};

/** Points earned on one lesson so far. */
export const pointsOf = (r: LessonRecord | undefined) =>
  r ? (r.learnedAt ? POINTS.learn : 0) + r.practiced * POINTS.practice + r.perfect * POINTS.perfect : 0;

export function summarise(lessons: Lesson[], progress: LessonProgress, deck: Deck, now = Date.now()): Summary {
  let discovered = 0;
  let mastered = 0;
  let perfect = 0;
  let points = 0;
  for (const lesson of lessons) {
    const stage = stageOf(lesson.id, progress, deck);
    if (stage !== 'new') discovered++;
    if (stage === 'mastered') mastered++;
    perfect += progress[lesson.id]?.perfect ?? 0;
    points += pointsOf(progress[lesson.id]);
  }
  return { total: lessons.length, discovered, mastered, due: practiceQueue(lessons, progress, deck, now).length, perfect, points };
}

/** Lessons ready to practise: due reviews first, then learned ones never practised. */
export function practiceQueue(lessons: Lesson[], progress: LessonProgress, deck: Deck, now = Date.now()) {
  const known = lessons.filter((l) => stageOf(l.id, progress, deck) !== 'new').map((l) => l.id);
  return queue(known, deck, now);
}

export type NextStep = { kind: 'practice'; ids: string[] } | { kind: 'learn'; id: string } | null;

/**
 * What the big "Continue" button does: practise what's due first (memory
 * fades), otherwise learn the next new lesson in teaching order.
 */
export function nextStep(ordered: Lesson[], progress: LessonProgress, deck: Deck, now = Date.now()): NextStep {
  const due = practiceQueue(ordered, progress, deck, now);
  if (due.length) return { kind: 'practice', ids: due.slice(0, PRACTICE_SET) };
  const fresh = ordered.find((l) => stageOf(l.id, progress, deck) === 'new');
  return fresh ? { kind: 'learn', id: fresh.id } : null;
}
