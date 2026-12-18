import AsyncStorage from '@react-native-async-storage/async-storage';

// Spaced repetition: things you get right come back at growing intervals,
// things you get wrong come back the same day.

export type Card = { due: number; intervalDays: number; reps: number; lapses: number };
export type Deck = Record<string, Card>;

const KEY = 'srs.v1';
const DAY = 86_400_000;
const RETRY_MS = 10 * 60_000;

export async function loadDeck(): Promise<Deck> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Deck) : {};
}

/** The card after one more review. First success waits a day, then 3, 7, 16, 35… */
export function nextCard(card: Card | undefined, correct: boolean, now: number): Card {
  const reps = (card?.reps ?? 0) + 1;
  if (!correct) return { due: now + RETRY_MS, intervalDays: 0, reps, lapses: (card?.lapses ?? 0) + 1 };
  const previous = card?.intervalDays ?? 0;
  const intervalDays = previous === 0 ? 1 : previous === 1 ? 3 : Math.round(previous * 2.3);
  return { due: now + intervalDays * DAY, intervalDays, reps, lapses: card?.lapses ?? 0 };
}

export async function recordReview(id: string, correct: boolean, now = Date.now()) {
  const deck = await loadDeck();
  deck[id] = nextCard(deck[id], correct, now);
  await AsyncStorage.setItem(KEY, JSON.stringify(deck));
  return deck;
}

/**
 * Orders ids for a session: cards that are due (most overdue first), then ones
 * never seen, in the order given. Cards not yet due are left out.
 */
export function queue(ids: string[], deck: Deck, now = Date.now()) {
  const due = ids.filter((id) => deck[id] && deck[id].due <= now).sort((a, b) => deck[a].due - deck[b].due);
  const fresh = ids.filter((id) => !deck[id]);
  return [...due, ...fresh];
}

export const dueCount = (ids: string[], deck: Deck, now = Date.now()) =>
  ids.filter((id) => deck[id] && deck[id].due <= now).length;

export const clearDeck = () => AsyncStorage.removeItem(KEY);
