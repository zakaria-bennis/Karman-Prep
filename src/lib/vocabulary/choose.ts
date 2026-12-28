// "Choose first" (founder, 2026-12-27): short rounds where the student chooses before the card turns. A
// transition: its class, then its type inside that class, in the founder's own names. A word, a prefix or a
// root: its meaning, out of four. Pure.
//
// A wrong choice must never be right as well. So a wrong meaning shares no idea (near-meanings.ts) with the right
// one, nor with another card written the same way ("in-" is both "into" and "not"), and it is always the
// same three for a card, so all of them could be read once (choose.test.ts holds the rule).
import { stableHash } from "@/lib/catalog-practice/picker";
import { deckCards, type Flashcard, type TransitionCard } from "./flashcards";
import { alike, ideasOf } from "./near-meanings";
import type { DeckId } from "./packs";
import { TRANSITION_TYPES } from "./transitions";

/** Cards in a round. */
export const ROUND = 7;
const MEANINGS = 4;
/** The most types shown at once. */
const TYPES = 6;

export const CLASSES = ["Continuing", "Contrast", "Cause and effect"] as const;

/** Types too close to be told apart from the word alone: never shown side by side. */
const CLOSE: readonly (readonly [string, string])[] = [
  ["Restatement", "Emphasis"],
  ["Restatement", "Summary"],
  ["Restatement", "Scope narrowing"],
  ["Emphasis", "Scope narrowing"],
  ["Emphasis", "Addition"],
  ["Addition", "Similarity"],
  ["Scope broadening", "Summary"],
  ["Chronological", "Frequency"],
  ["Chronological", "Summary"],
];
const close = (a: string, b: string) =>
  CLOSE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

/** The types of a class to choose from, the right one among them, in the order the lessons teach them. */
export function typesFor(card: Pick<TransitionCard, "id" | "group" | "type">): string[] {
  const all = Object.values(TRANSITION_TYPES)
    .filter((t) => t.group === card.group)
    .map((t) => t.label as string);
  if (all.length <= TYPES) return all;
  const others = all
    .filter((t) => t !== card.type && !close(t, card.type))
    .sort((a, b) => stableHash(card.id + a) - stableHash(card.id + b))
    .slice(0, TYPES - 1);
  return all.filter((t) => t === card.type || others.includes(t));
}

type Meant = Exclude<Flashcard, TransitionCard>;
const bare = (front: string) => front.replace(/-/g, "");
const deckOf = (card: Meant): DeckId =>
  card.deck === "word" ? "words" : card.deck === "prefix" ? "prefixes" : "roots";

/** The card's meaning and three wrong ones, in a fixed order that says nothing. */
export function meaningsFor(card: Meant): string[] {
  const pool = deckCards(deckOf(card)) as Meant[];
  const same = pool.filter((c) => bare(c.front) === bare(card.front));
  const right = new Set(same.flatMap((c) => [...ideasOf(c.meaning)]));
  const kind = (c: Meant) => (c.deck === "word" ? c.pos : c.deck);
  const others = pool
    .filter((c) => !same.includes(c) && !alike(c.front, card.front))
    .map((c) => ({ c, ideas: [...ideasOf(c.meaning)] }))
    .filter(({ ideas }) => !ideas.some((i) => right.has(i)))
    .sort((a, b) => stableHash(card.id + a.c.id) - stableHash(card.id + b.c.id));
  const wrong: string[] = [];
  const taken = new Set<string>();
  const add = (list: typeof others, near: boolean) => {
    for (const { c, ideas } of list) {
      if (wrong.length === MEANINGS - 1) return;
      if (wrong.includes(c.meaning) || (!near && ideas.some((i) => taken.has(i)))) continue;
      ideas.forEach((i) => taken.add(i));
      wrong.push(c.meaning);
    }
  };
  // the same part of speech, and none near another; then near each other; then any word at all
  const own = others.filter(({ c }) => kind(c) === kind(card));
  add(own, false);
  add(own, true);
  add(others, true);
  return [card.meaning, ...wrong].sort(
    (a, b) => stableHash(card.id + "|" + a) - stableHash(card.id + "|" + b)
  );
}

/** The cards of a pile in rounds: the missed ones first, each round of seven at most. */
export function roundsOf(ids: readonly string[], missed: readonly string[]): string[][] {
  const order = [
    ...ids.filter((id) => missed.includes(id)),
    ...ids.filter((id) => !missed.includes(id)),
  ];
  const out: string[][] = [];
  for (let i = 0; i < order.length; i += ROUND) out.push(order.slice(i, i + ROUND));
  return out;
}
