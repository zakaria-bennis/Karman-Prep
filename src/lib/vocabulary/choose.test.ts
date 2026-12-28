import { describe, expect, it } from "vitest";
import { meaningsFor, roundsOf, typesFor } from "./choose";
import { deckCards, type Flashcard, type TransitionCard } from "./flashcards";
import { alike, ideasOf } from "./near-meanings";

type Meant = Exclude<Flashcard, TransitionCard>;
const bare = (s: string) => s.replace(/-/g, "");

describe("Choose first", () => {
  it("gives every card its meaning and three that are never right as well", () => {
    for (const deck of ["prefixes", "roots", "words"] as const) {
      const cards = deckCards(deck) as Meant[];
      for (const card of cards) {
        const choices = meaningsFor(card);
        expect(new Set(choices).size, card.id).toBe(4);
        expect(choices, card.id).toContain(card.meaning);
        // "in-" is both "into" and "not": neither is ever a wrong choice for the other
        const right = new Set(
          cards
            .filter((c) => bare(c.front) === bare(card.front))
            .flatMap((c) => [...ideasOf(c.meaning)])
        );
        for (const wrong of choices.filter((c) => c !== card.meaning)) {
          expect(
            [...ideasOf(wrong)].filter((i) => right.has(i)),
            `${card.id}: ${wrong}`
          ).toEqual([]);
          const from = cards.filter((c) => c.meaning === wrong);
          expect(
            from.some((c) => !alike(c.front, card.front)),
            `${card.id}: ${wrong}`
          ).toBe(true);
        }
      }
    }
    // every card against every other: about 6 seconds on GitHub's computers
  }, 30_000);
  it("gives the same choices each time", () => {
    const [card] = deckCards("roots") as Meant[];
    expect(meaningsFor(card)).toEqual(meaningsFor(card));
  });
  it("shows a transition at most six types of its class, never a pair too close to tell apart", () => {
    for (const card of deckCards("transitions") as TransitionCard[]) {
      const types = typesFor(card);
      expect(types, card.id).toContain(card.type);
      expect(types.length, card.id).toBe(
        { Continuing: 6, Contrast: 6, "Cause and effect": 3 }[card.group]
      );
      if (card.type === "Restatement") expect(types).not.toContain("Emphasis");
    }
  });
  it("cuts a pile into rounds of seven, the missed cards first", () => {
    const ids = Array.from({ length: 9 }, (_, i) => `c${i}`);
    expect(roundsOf(ids, ["c8", "c3"])).toEqual([
      ["c3", "c8", "c0", "c1", "c2", "c4", "c5"],
      ["c6", "c7"],
    ]);
  });
});
