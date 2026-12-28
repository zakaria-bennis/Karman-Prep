// When a flashcard comes back (founder, 2026-12-27: "Cards that come back"). Pure.
//
// Not yet puts the card back under the pile, and it returns 2, 5 and 12 days later, each day it is known.
// A card known the first time returns once, 12 days later. Known on its last return, it is done.
// A card known before its day (the same pack gone through again) keeps its day; Not yet always starts it over.
import { addDayKey } from "@/lib/dates/calendar-days";

/** The place of a card on its way: 0 to 2 are returns still to come, 3 is known. */
export type CardStep = 0 | 1 | 2 | 3;
export interface CardState {
  step: CardStep;
  /** The day it comes back, or null once it is known. */
  due: string | null;
}
export type CardStates = Readonly<Record<string, CardState>>;

/** Days from the return before (from the Not yet, for the first): 2, 5 and 12 days in all. */
const GAPS = [2, 3, 7] as const;
/** Days until a card known the first time is asked once more. */
const ONCE_MORE = 12;
/** The furthest off a return can be. */
export const FURTHEST_DAYS = ONCE_MORE;

/** The most cards one sitting brings back by themselves. */
export const MOST_BACK = 20;
/** Fewer than this go in front of a pack of new cards; from this many on, they are the day's cards. */
export const BACK_ALONE = 10;

export function nextCard(was: CardState | undefined, got: boolean, day: string): CardState {
  if (!got) return { step: 0, due: addDayKey(day, GAPS[0]) };
  if (!was) return { step: 2, due: addDayKey(day, ONCE_MORE) };
  if (was.due === null || was.due > day) return was;
  const step = (was.step + 1) as 1 | 2 | 3;
  return { step, due: step === 3 ? null : addDayKey(day, GAPS[step]) };
}

/** The cards that are back on `day`, the longest waiting first. */
export function backOn(states: CardStates, day: string): string[] {
  return Object.entries(states)
    .filter((e): e is [string, CardState & { due: string }] => e[1].due !== null && e[1].due <= day)
    .sort(([a, x], [b, y]) => x.due.localeCompare(y.due) || a.localeCompare(b))
    .map(([id]) => id);
}

/** A pile of cards being gone through, as it is kept on the device. */
export interface Pile {
  /** The cards still in it, the top one first. */
  left: readonly string[];
  /** Said Not yet to at least once. */
  missed: readonly string[];
  /** Every card that was ever in it. */
  all: readonly string[];
}

/** The pile to start on: what is back, then what is new (or what was left of it last time). */
export function pileOf(back: readonly string[], rest: readonly string[], kept?: Pile): Pile {
  const left = kept?.left ?? rest;
  const first = back.filter((id) => !left.includes(id));
  return {
    left: [...first, ...left],
    missed: kept?.missed ?? [],
    all: [...new Set([...first, ...(kept?.all ?? rest)])],
  };
}

/** The pile after the top card: gone, or under all the others. */
export function answer(pile: Pile, got: boolean): Pile {
  const [top, ...others] = pile.left;
  if (top === undefined) return pile;
  if (got) return { ...pile, left: others };
  return {
    ...pile,
    left: [...others, top],
    missed: pile.missed.includes(top) ? pile.missed : [...pile.missed, top],
  };
}

/** Cards the account knew were back, read after the pile was already on screen: they go in right under the
 *  top card, so the one being looked at never changes. A card already in this pile stays where it is. */
export function slipIn(pile: Pile, back: readonly string[]): Pile {
  const more = back.filter((id) => !pile.all.includes(id));
  if (!more.length || !pile.left.length) return pile;
  return {
    ...pile,
    left: [pile.left[0], ...more, ...pile.left.slice(1)],
    all: [...pile.all, ...more],
  };
}
