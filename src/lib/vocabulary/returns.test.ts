import { describe, expect, it } from "vitest";
import { cardById, deckCards } from "./flashcards";
import { DECKS } from "./packs";
import { answer, backOn, nextCard, pileOf, slipIn, type CardState } from "./returns";

const DAY = "2027-01-04";

describe("when a card comes back", () => {
  it("returns 2, 5 and 12 days after Not yet, and is then known", () => {
    const missed = nextCard(undefined, false, DAY);
    expect(missed).toEqual({ step: 0, due: "2027-01-06" });
    const second = nextCard(missed, true, "2027-01-06");
    expect(second).toEqual({ step: 1, due: "2027-01-09" });
    const third = nextCard(second, true, "2027-01-09");
    expect(third).toEqual({ step: 2, due: "2027-01-16" });
    expect(nextCard(third, true, "2027-01-16")).toEqual({ step: 3, due: null });
  });
  it("returns once, after 12 days, when it was known the first time", () => {
    const once = nextCard(undefined, true, DAY);
    expect(once).toEqual({ step: 2, due: "2027-01-16" });
    expect(nextCard(once, true, "2027-01-18")).toEqual({ step: 3, due: null });
  });
  it("keeps its day when known early, and starts over on any Not yet", () => {
    const missed = nextCard(undefined, false, DAY);
    // Got it later in the same pile does not take the return away
    expect(nextCard(missed, true, DAY)).toBe(missed);
    const known: CardState = { step: 3, due: null };
    expect(nextCard(known, true, DAY)).toBe(known);
    expect(nextCard(known, false, DAY)).toEqual(missed);
  });
  it("lists what is back, the longest waiting first", () => {
    const states = {
      b: { step: 0, due: DAY },
      a: { step: 0, due: DAY },
      late: { step: 1, due: "2026-12-30" },
      soon: { step: 1, due: "2027-01-05" },
      known: { step: 3, due: null },
    } as const;
    expect(backOn(states, DAY)).toEqual(["late", "a", "b"]);
  });
});

describe("the pile", () => {
  it("starts with what is back, each card once", () => {
    expect(pileOf(["x", "b"], ["a", "b"])).toEqual({
      left: ["x", "a", "b"],
      missed: [],
      all: ["x", "a", "b"],
    });
  });
  it("lets a known card go and puts a missed one under the others", () => {
    const pile = pileOf([], ["a", "b", "c"]);
    const one = answer(pile, false);
    expect(one).toMatchObject({ left: ["b", "c", "a"], missed: ["a"] });
    expect(answer(one, true)).toMatchObject({ left: ["c", "a"], missed: ["a"] });
    expect(answer(pileOf([], ["a"]), false)).toMatchObject({ left: ["a"], missed: ["a"] });
  });
  it("slips late cards in under the top one, and never one already gone through", () => {
    const pile = answer(pileOf([], ["a", "b", "c"]), true);
    expect(slipIn(pile, ["x", "a", "c"]).left).toEqual(["b", "x", "c"]);
    expect(slipIn(pile, ["a"])).toBe(pile);
  });
});

it("gives every card an id of its own, short enough to keep", () => {
  const cards = DECKS.flatMap((d) => deckCards(d.id));
  expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  expect(cards.every((c) => c.id.length <= 80)).toBe(true);
  expect(cardById(cards[700].id)?.card.id).toBe(cards[700].id);
  expect(cardById("word:gone")).toBeUndefined();
});
