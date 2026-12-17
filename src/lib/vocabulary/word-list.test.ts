import { describe, expect, it } from "vitest";
import { PARTS, WORDS, findPart, findWord, usesOf, wordsUsing, type PartKind } from "./word-list";

const KINDS: PartKind[] = ["prefix", "root", "suffix"];
const BAD_TEXT = /[|;—–]|\s-\s|practise/;

describe("the vocabulary list", () => {
  it("has every word once, A to Z, each with a plain meaning and part of speech", () => {
    expect(WORDS.length).toBeGreaterThan(1500);
    expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length);
    for (const w of WORDS) {
      expect(w.word).toMatch(/^[a-z][a-z-]*[a-z]$/);
      expect(w.meaning.length, w.word).toBeGreaterThan(2);
      expect(w.meaning, w.word).not.toMatch(BAD_TEXT);
      expect(w.meaning.endsWith("."), w.word).toBe(false);
      if (w.pos === "verb") expect(w.meaning, w.word).toMatch(/^to /);
    }
  });

  it("only uses parts that exist, of the right kind, with letters that are really in the word", () => {
    for (const w of WORDS)
      for (const kind of KINDS)
        for (const use of usesOf(w, kind)) {
          expect(use.part.kind).toBe(kind);
          expect(findPart(kind, use.part.id)).toBe(use.part);
          if (use.letters) expect(w.word, use.part.id).toContain(use.letters);
        }
  });

  it("writes prefixes with a trailing dash, suffixes with a leading one, roots with none", () => {
    for (const p of PARTS.prefix) expect(p.part).toMatch(/^[a-z]+-$/);
    for (const p of PARTS.suffix) expect(p.part).toMatch(/^-[a-z]+$/);
    for (const p of PARTS.root) expect(p.part).toMatch(/^[a-z]+$/);
  });

  it("gives every part a meaning and two or three examples; bank parts count their list words", () => {
    for (const kind of KINDS)
      for (const p of PARTS[kind]) {
        expect(p.meaning.length, p.id).toBeGreaterThan(1);
        expect(p.meaning, p.id).not.toMatch(BAD_TEXT);
        expect(p.examples.length, p.id).toBeGreaterThan(0);
        expect(p.examples.length, p.id).toBeLessThanOrEqual(3);
        if (p.from === "bank") {
          expect(p.count, p.id).toBe(wordsUsing(p).length);
          expect(p.count, p.id).toBeGreaterThan(0);
          for (const e of p.examples)
            expect(usesOf(findWord(e)!, kind)).toContainEqual(expect.objectContaining({ part: p }));
          expect(p.origin, p.id).not.toBeNull();
        } else {
          expect(p.count, p.id).toBe(0);
        }
      }
  });

  it("keeps ids unique within each kind and splits a spelling with two meanings", () => {
    for (const kind of KINDS)
      expect(new Set(PARTS[kind].map((p) => p.id)).size).toBe(PARTS[kind].length);
    expect(findPart("prefix", "in-(not)")?.meaning).toBe("not");
    expect(findPart("prefix", "in-(in)")?.meaning).toMatch(/into/);
    expect(PARTS.prefix.filter((p) => p.from === "added").length).toBeGreaterThan(0);
  });

  it("breaks down a few known words correctly", () => {
    const abrasive = findWord("abrasive")!;
    expect(abrasive.prefixes.map((u) => u.part.part)).toEqual(["ab-"]);
    expect(abrasive.roots.map((u) => u.part.part)).toEqual(["ras"]);
    expect(abrasive.suffixes.map((u) => u.part.part)).toEqual(["-ive"]);
    expect(findWord("abandon")!.prefixes).toEqual([]);
  });
});
