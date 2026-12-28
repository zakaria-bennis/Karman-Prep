// The four flashcard sets and how each is cut into packs of twenty (founder, 2026-12-22). Kept apart from the
// cards themselves (flashcards.ts), so the study plan can hand out a pack without loading 1,500 words.

export type DeckId = "prefixes" | "roots" | "words" | "transitions";

export const DECKS: readonly { id: DeckId; label: string }[] = [
  { id: "prefixes", label: "Prefixes" },
  { id: "roots", label: "Roots" },
  { id: "words", label: "Vocabulary" },
  { id: "transitions", label: "Transitions" },
];

/** How many cards each set holds; flashcards.test.ts holds these to the cards themselves. */
export const DECK_SIZE: Record<DeckId, number> = {
  prefixes: 86,
  roots: 502,
  words: 400,
  transitions: 125,
};

/** Cards in a pack. */
export const PACK = 20;

/** The packs of a deck of `total` cards, as [first, end) places. A last pack of under five joins the one
 *  before it. */
export function packsOf(total: number): { start: number; end: number }[] {
  const count = Math.max(1, Math.floor(total / PACK) + (total % PACK >= 5 ? 1 : 0));
  return Array.from({ length: count }, (_, i) => ({
    start: i * PACK,
    end: i === count - 1 ? total : (i + 1) * PACK,
  }));
}

/** One pack of one set, by its id ("transitions-1", counted from 1). */
export interface DeckPack {
  id: string;
  deck: DeckId;
  label: string;
  /** Which pack, from 1, and how many the set has. */
  number: number;
  of: number;
  start: number;
  end: number;
}

const ALL: readonly DeckPack[] = DECKS.flatMap(({ id: deck, label }) =>
  packsOf(DECK_SIZE[deck]).map((p, i, { length }) => ({
    id: `${deck}-${i + 1}`,
    deck,
    label,
    number: i + 1,
    of: length,
    ...p,
  }))
);
const BY_ID = new Map(ALL.map((p) => [p.id, p]));

export const deckPack = (id: string) => BY_ID.get(id);
export const packsIn = (deck: DeckId) => ALL.filter((p) => p.deck === deck);

/** In place of a pack's id: the cards that are back, from every set (returns.ts). */
export const BACK_PACK = "back";
/** Whether the study plan may name it: a pack, or the cards that are back. */
export const isPackId = (id: string) => id === BACK_PACK || BY_ID.has(id);
