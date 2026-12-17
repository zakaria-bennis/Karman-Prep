import { describe, expect, it } from "vitest";
import { GRAMMAR_RULES } from "@/data/vocabulary/grammar-rules";
import { SKILLS72 } from "@/lib/skills/ids72";
import { DECKS, breakdownOf, deckCards, ruleCards, type WordCard } from "./flashcards";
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
  it("has three decks and every part, word and rule in them", () => {
    expect(DECKS.map((d) => d.label)).toEqual(["Word parts", "Vocabulary", "Grammar"]);
    const parts = PARTS.prefix.length + PARTS.root.length + PARTS.suffix.length;
    expect(deckCards("parts")).toHaveLength(parts);
    expect(deckCards("words").length).toBeGreaterThan(1500);
    expect(deckCards("grammar")).toEqual(ruleCards());
    expect(ruleCards()).toHaveLength(GRAMMAR_RULES.length);
  });

  it("shows prefixes, then roots, then suffixes", () => {
    const kinds = deckCards("parts").map((c) => c.deck);
    expect(kinds[0]).toBe("prefix");
    expect(kinds.at(-1)).toBe("suffix");
    expect(kinds.lastIndexOf("prefix")).toBeLessThan(kinds.indexOf("root"));
    expect(kinds.lastIndexOf("root")).toBeLessThan(kinds.indexOf("suffix"));
  });

  it("puts the part on the front and its meaning and examples on the back", () => {
    const card = deckCards("parts").find((c) => c.id === "prefix:ab-");
    expect(card).toMatchObject({ front: "ab-", meaning: "away, from" });
    expect(card && "examples" in card && card.examples.length).toBeGreaterThan(0);
  });

  it("puts the word on the front and its meaning and an honest breakdown on the back", () => {
    const card = deckCards("words").find((c) => c.front === "abandon") as WordCard;
    expect(card.meaning).toMatch(/give up/);
    expect(card.breakdown.map((l) => l.text)).toEqual(["No prefix", "No clear root", "No suffix"]);
    const lines = breakdownOf(findWord("abrasive")!).map((l) => l.text);
    expect(lines[0]).toBe("Prefix: ab- (away, from, Latin)");
  });
});

describe("grammar rules", () => {
  it("covers every Standard English Conventions skill and transitions, with short rules", () => {
    const conventions = SKILLS72.filter((s) => s.domain === "Standard English Conventions");
    expect(conventions).toHaveLength(12);
    for (const s of conventions)
      expect(GRAMMAR_RULES.filter((r) => r.skillId === s.id).length, s.id).toBeGreaterThan(1);
    expect(GRAMMAR_RULES.some((r) => r.topic === "Transitions")).toBe(true);
    const ids = new Set(SKILLS72.map((s) => s.id));
    for (const r of GRAMMAR_RULES) {
      expect(ids.has(r.skillId), r.id).toBe(true);
      expect(r.rule.split(/[.;] /).length, r.id).toBeLessThanOrEqual(2);
      expect(r.name.length, r.id).toBeLessThanOrEqual(32);
    }
    expect(new Set(GRAMMAR_RULES.map((r) => r.id)).size).toBe(GRAMMAR_RULES.length);
  });

  it("keeps each topic's rules together", () => {
    const seen: string[] = [];
    for (const r of GRAMMAR_RULES) if (seen.at(-1) !== r.topic) seen.push(r.topic);
    expect(new Set(seen).size).toBe(seen.length);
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
