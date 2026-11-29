// How a student marks a flashcard, and when it comes back: simple spaced repetition in five boxes.
//   "know"      the card moves up a box and comes back after 1, 3, 7, 14, then 30 days
//   "learning"  back to the first box; it comes back later in this same session
//   "later"     it keeps its box and comes back tomorrow
// The founder has not yet seen how the marking looks (it awaits his mockup), so the flashcard screen does not
// show these choices yet; this is the logic behind them, kept per device in the browser.

export type Mark = "know" | "learning" | "later";

export interface CardProgress {
  /** 0: still learning. 1 to 5: known, longer gaps each box. */
  box: number;
  /** When it is due again, in milliseconds since 1970. */
  due: number;
  /** How many times it has been marked. */
  seen: number;
}

export type ReviewState = Readonly<Record<string, CardProgress>>;

const DAY = 86_400_000;
/** Days before a known card comes back, by box. */
export const KNOW_GAP_DAYS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = KNOW_GAP_DAYS.length;

export function mark(state: ReviewState, cardId: string, how: Mark, now: number): ReviewState {
  const was = state[cardId] ?? { box: 0, due: now, seen: 0 };
  let next: CardProgress;
  if (how === "know") {
    const box = Math.min(was.box + 1, MAX_BOX);
    next = { box, due: now + KNOW_GAP_DAYS[box - 1] * DAY, seen: was.seen + 1 };
  } else if (how === "learning") {
    next = { box: 0, due: now, seen: was.seen + 1 };
  } else {
    next = { box: was.box, due: now + DAY, seen: was.seen + 1 };
  }
  return { ...state, [cardId]: next };
}

/** The cards to study now, in order: cards still being learned first (the longest waiting first), then cards
 *  never seen, in deck order. Known cards wait until they are due. */
export function studyOrder<T extends { id: string }>(
  cards: readonly T[],
  state: ReviewState,
  now: number
): T[] {
  const due = cards.filter((c) => state[c.id] && state[c.id].due <= now);
  const fresh = cards.filter((c) => !state[c.id]);
  due.sort((a, b) => state[a.id].due - state[b.id].due);
  return [...due, ...fresh];
}

export interface DeckTally {
  known: number;
  learning: number;
  fresh: number;
}

export function tally(cards: readonly { id: string }[], state: ReviewState): DeckTally {
  let known = 0;
  let learning = 0;
  for (const c of cards) {
    const p = state[c.id];
    if (!p) continue;
    if (p.box > 0) known++;
    else learning++;
  }
  return { known, learning, fresh: cards.length - known - learning };
}

const KEY = "karman:flashcards:v1";

/** The saved progress, or an empty one when the browser has none or blocks storage. */
export function loadReview(): ReviewState {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, CardProgress> = {};
    for (const [id, p] of Object.entries(parsed as Record<string, unknown>)) {
      const v = p as Partial<CardProgress>;
      if (typeof v.box === "number" && typeof v.due === "number" && typeof v.seen === "number")
        out[id] = { box: v.box, due: v.due, seen: v.seen };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveReview(state: ReviewState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage blocked or full: progress lasts for this visit only
  }
}
