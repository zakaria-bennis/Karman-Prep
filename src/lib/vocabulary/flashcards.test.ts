import { describe, expect, it } from "vitest";
import { breakdownOf, deckCards, type WordCard } from "./flashcards";
import { DECKS, DECK_SIZE, packsOf } from "./packs";
import { TRANSITION_TYPES, transitions } from "./transitions";
import { PARTS, findWord } from "./word-list";
import {
  HINT_UNLOCKS_ON_GUESS,
  dailyAnswer,
  hintOpen,
  localDay,
  restoreDay,
  wordlineAnswers,
  wordlineHint,
} from "./wordline";

describe("flashcard decks", () => {
  it("has four decks and no suffixes", () => {
    expect(DECKS.map((d) => d.label)).toEqual(["Prefixes", "Roots", "Vocabulary", "Transitions"]);
    expect(deckCards("prefixes")).toHaveLength(PARTS.prefix.length);
    expect(deckCards("roots")).toHaveLength(PARTS.root.length);
    const words = deckCards("words").map((c) => c.front);
    expect(words).toHaveLength(400);
    expect(new Set(words).size).toBe(400);
    expect(packsOf(words.length).every((p) => p.end - p.start === 20)).toBe(true);
    expect(DECKS.flatMap((d) => deckCards(d.id)).some((c) => c.deck === "suffix")).toBe(false);
  });

  it("knows each set's size without loading its cards", () => {
    for (const d of DECKS) expect(DECK_SIZE[d.id], d.id).toBe(deckCards(d.id).length);
  });

  it("cuts a deck into packs of twenty, a very short last one joined to the one before", () => {
    const sizes = (n: number) => packsOf(n).map((p) => p.end - p.start);
    expect(sizes(95)).toEqual([20, 20, 20, 20, 15]);
    expect(sizes(42)).toEqual([20, 22]);
    expect(sizes(3)).toEqual([3]);
  });

  it("puts the part on the front and its meaning and examples on the back", () => {
    const card = deckCards("prefixes").find((c) => c.id === "prefix:ab-");
    expect(card).toMatchObject({ front: "ab-", meaning: "away, from" });
    expect(card && "examples" in card && card.examples.length).toBeGreaterThan(0);
  });

  it("puts the word on the front and its meaning and an honest breakdown on the back", () => {
    const card = deckCards("words").find((c) => c.front === "abate") as WordCard;
    expect(card.meaning).toMatch(/less strong/);
    expect(card.breakdown.map((l) => l.text)).toEqual(["No prefix", "No clear root"]);
    const lines = breakdownOf(findWord("abrasive")!).map((l) => l.text);
    expect(lines[0]).toBe("Prefix: ab- (away, from, Latin)");
  });
});

describe("transitions", () => {
  it("has his 120 and the five added since, each once, of four words or fewer, used in its own example", () => {
    expect(transitions).toHaveLength(125);
    expect(new Set(transitions.map((t) => t.text)).size).toBe(125);
    for (const t of transitions) {
      expect(t.text.split(" ").length, t.text).toBeLessThanOrEqual(4);
      expect(t.example.toLowerCase(), t.text).toContain(t.text);
    }
  });

  it("sorts them into the founder's subclasses", () => {
    const count = (type: string) => transitions.filter((t) => t.type === type).length;
    expect(Object.keys(TRANSITION_TYPES).map((t) => [t, count(t)])).toEqual([
      ["addition", 6],
      ["similar", 2],
      ["narrow", 6],
      ["broaden", 4],
      ["restate", 2],
      ["emphasis", 2],
      ["summary", 4],
      ["chronological", 36],
      ["frequency", 10],
      ["place", 3],
      ["judgment", 2],
      ["general", 3],
      ["comparison", 6],
      ["despite", 8],
      ["concession", 5],
      ["replacement", 6],
      ["correction", 4],
      ["result", 11],
      ["purpose", 2],
      ["method", 3],
    ]);
  });
});

describe("Wordline", () => {
  it("unlocks the hint on the third guess and asks list words of 5 to 9 letters", () => {
    expect(HINT_UNLOCKS_ON_GUESS).toBe(3);
    expect(hintOpen(1)).toBe(false);
    expect(hintOpen(2)).toBe(true);
    const answers = wordlineAnswers();
    expect(answers.length).toBeGreaterThan(700);
    for (const w of answers) expect(w.word).toMatch(/^[a-z]{5,9}$/);
  });

  it("gives everyone the same word on a day, and a new one the next day", () => {
    expect(dailyAnswer("2026-12-10")).toBe(dailyAnswer("2026-12-10"));
    expect(dailyAnswer("2026-12-11")).not.toBe(dailyAnswer("2026-12-10"));
    const days = Array.from({ length: 60 }, (_, i) =>
      dailyAnswer(new Date(Date.UTC(2026, 11, 10 + i)).toISOString().slice(0, 10))
    );
    expect(new Set(days).size).toBe(60);
    expect(localDay(new Date(2026, 11, 9, 23, 59))).toBe("2026-12-09");
    expect(localDay(new Date(2026, 11, 10, 0, 1))).toBe("2026-12-10");
  });

  it("keeps the day's game, and starts fresh on a new day or broken data", () => {
    const day = "2026-12-10";
    const length = dailyAnswer(day).word.length;
    const guess = "a".repeat(length);
    const saved = JSON.stringify({ day, guesses: [guess], hint: "root" });
    expect(restoreDay(saved, day)).toEqual({ day, guesses: [guess], hint: "root" });
    expect(restoreDay(saved, "2026-12-11")).toEqual({
      day: "2026-12-11",
      guesses: [],
      hint: null,
    });
    expect(restoreDay("{not json", day)).toEqual({ day, guesses: [], hint: null });
    expect(restoreDay(JSON.stringify({ day, guesses: ["x"], hint: null }), day).guesses).toEqual(
      []
    );
  });

  it("fills in the part's letters and says what it means", () => {
    const hint = wordlineHint(findWord("abrasive")!, "root");
    expect(hint).toMatchObject({ found: true, part: "ras", letters: "ras", positions: [2, 3, 4] });
    expect(hint.text).toMatch(/^ras means /);
    const suffix = wordlineHint(findWord("abrasive")!, "suffix");
    expect(suffix).toMatchObject({ found: true, positions: [5, 6, 7] });
  });

  it("says so when the word has no such part, and that is the hint used", () => {
    expect(wordlineHint(findWord("abandon")!, "prefix")).toEqual({
      kind: "prefix",
      found: false,
      text: "No prefix. Out of luck.",
    });
  });
});
