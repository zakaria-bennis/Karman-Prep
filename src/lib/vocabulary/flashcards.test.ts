import { describe, expect, it } from "vitest";
import { GRAMMAR_RULES } from "@/data/vocabulary/grammar-rules";
import { mark, studyOrder, tally, KNOW_GAP_DAYS, type ReviewState } from "./card-review";
import { DECKS, breakdownOf, deckCards, filterOptions, type WordCard } from "./flashcards";
import { CONVENTIONS_SKILLS, fixCards, loadGrammarDeck, plain, ruleCards } from "./grammar-deck";
import { PARTS, findWord } from "./word-list";
import {
  HINT_UNLOCKS_ON_GUESS,
  hintOpen,
  pickAnswer,
  wordlineAnswers,
  wordlineHint,
} from "./wordline";

describe("flashcard decks", () => {
  it("has no empty deck and one card per part or word", () => {
    for (const deck of ["prefix", "root", "suffix"] as const)
      expect(deckCards(deck)).toHaveLength(PARTS[deck].length);
    expect(deckCards("word").length).toBeGreaterThan(1500);
    expect(ruleCards().length).toBe(GRAMMAR_RULES.length);
    expect(DECKS.map((d) => d.id)).toEqual(["prefix", "root", "suffix", "word", "grammar"]);
  });

  it("puts the part on the front and its meaning and examples on the back", () => {
    const card = deckCards("prefix").find((c) => c.id === "prefix:ab-");
    expect(card).toMatchObject({ front: "ab-", meaning: "away, from" });
    expect(card && "examples" in card && card.examples.length).toBeGreaterThan(0);
  });

  it("puts the word on the front and its meaning and an honest breakdown on the back", () => {
    const card = deckCards("word").find((c) => c.front === "abandon") as WordCard;
    expect(card.meaning).toMatch(/give up/);
    expect(card.breakdown.map((l) => l.text)).toEqual(["No prefix", "No clear root", "No suffix"]);
    const lines = breakdownOf(findWord("abrasive")!).map((l) => l.text);
    expect(lines[0]).toBe("Prefix: ab- (away, from, Latin)");
  });

  it("filters by a prefix or a root", () => {
    const words = deckCards("word", { kind: "prefix", id: "ab-" }) as WordCard[];
    expect(words.length).toBeGreaterThan(2);
    for (const w of words) expect(w.breakdown.some((l) => l.part === "ab-")).toBe(true);
    const roots = deckCards("root", { kind: "prefix", id: "ab-" });
    expect(roots.length).toBeGreaterThan(0);
    expect(roots.length).toBeLessThan(PARTS.root.length);
    expect(deckCards("word", { kind: "root", id: "no-such-root" })).toEqual([]);
    const options = filterOptions("root");
    expect(options.every((p) => p.count >= 2)).toBe(true);
    expect(options[0].count).toBeGreaterThanOrEqual(options[options.length - 1].count);
  });
});

describe("grammar deck", () => {
  it("covers all twelve Standard English Conventions skills with rule cards", () => {
    expect(CONVENTIONS_SKILLS).toHaveLength(12);
    for (const id of CONVENTIONS_SKILLS)
      expect(GRAMMAR_RULES.filter((r) => r.skillId === id).length, id).toBeGreaterThan(1);
    for (const r of GRAMMAR_RULES)
      expect(r.rule.split(/[.;] /).length, r.id).toBeLessThanOrEqual(2);
  });

  it("builds a sentence to fix from a worked example", () => {
    const cards = fixCards("rw-sentence-boundaries", {
      examples: [
        {
          title: "Two full sentences",
          problem: "Which choice?",
          passage: "The zoo opened in ______ it held a few <i>deer</i>.",
          choices: ["1870,", "1870;"],
          right: 1,
          steps: [],
          answer: "1870;",
        },
      ],
    });
    expect(cards).toEqual([
      expect.objectContaining({
        front: "The zoo opened in 1870, it held a few deer.",
        example: "The zoo opened in 1870; it held a few deer.",
        kind: "fix",
      }),
    ]);
    expect(plain("**Full** <u>stop</u>")).toBe("Full stop");
  });

  it("loads rule cards and fix cards from the real lessons", async () => {
    const deck = await loadGrammarDeck();
    expect(deck.filter((c) => c.kind === "fix").length).toBeGreaterThan(10);
    for (const c of deck) expect(c.front).not.toContain("______");
  });
});

describe("marking cards", () => {
  const now = Date.UTC(2026, 10, 29);
  const DAY = 86_400_000;
  const cards = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("moves a known card up a box and brings it back later each time", () => {
    let s: ReviewState = {};
    s = mark(s, "a", "know", now);
    expect(s.a).toEqual({ box: 1, due: now + KNOW_GAP_DAYS[0] * DAY, seen: 1 });
    s = mark(s, "a", "know", now);
    expect(s.a.box).toBe(2);
    expect(s.a.due).toBe(now + 3 * DAY);
    for (let i = 0; i < 10; i++) s = mark(s, "a", "know", now);
    expect(s.a.box).toBe(5);
  });

  it("sends a card still being learned back to the start and shows it first", () => {
    let s = mark({}, "b", "know", now);
    s = mark(s, "b", "learning", now);
    expect(s.b.box).toBe(0);
    s = mark(s, "c", "later", now);
    expect(s.c.due).toBe(now + DAY);
    expect(studyOrder(cards, s, now).map((c) => c.id)).toEqual(["b", "a"]);
    expect(tally(cards, s)).toEqual({ known: 0, learning: 2, fresh: 1 });
  });
});

describe("Wordline hints", () => {
  it("unlocks on the third guess and asks list words of 5 to 9 letters", () => {
    expect(HINT_UNLOCKS_ON_GUESS).toBe(3);
    expect(hintOpen(1)).toBe(false);
    expect(hintOpen(2)).toBe(true);
    const asked = new Set(
      wordlineAnswers()
        .slice(1)
        .map((w) => w.word)
    );
    expect(pickAnswer(asked, () => 0.5).word).toBe(wordlineAnswers()[0].word);
    const answers = wordlineAnswers();
    expect(answers.length).toBeGreaterThan(700);
    for (const w of answers) expect(w.word).toMatch(/^[a-z]{5,9}$/);
  });

  it("fills in the part's letters and says what it means", () => {
    const hint = wordlineHint(findWord("abrasive")!, "root");
    expect(hint).toMatchObject({ found: true, part: "ras", letters: "ras", positions: [2, 3, 4] });
    expect(hint.text).toMatch(/^ras means /);
    const suffix = wordlineHint(findWord("abrasive")!, "suffix");
    expect(suffix).toMatchObject({ found: true, positions: [5, 6, 7] });
  });

  it("says so when the word has no such part", () => {
    expect(wordlineHint(findWord("abandon")!, "prefix")).toEqual({
      kind: "prefix",
      found: false,
      text: "No prefix. Out of luck.",
    });
  });
});
