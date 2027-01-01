import { describe, expect, it } from "vitest";
import { cased, mixed, scattered, piecesOf, placesOf, plainOf, wordsOf, type Word } from "./words";

const say = (w: Word) => plainOf(w.runs.map((r) => r.value).join(""));

describe("a lesson's text as words", () => {
  it("keeps math whole and finds the gap", () => {
    const words = wordsOf("The slope is $\\frac{2}{3}$ when []");
    expect(words.map(say)).toEqual(["The", "slope", "is", "\\frac{2}{3}", "when", ""]);
    expect(words[5].gap).toBe(0);
  });

  it("finds a gap that stands against a word", () => {
    const words = wordsOf("mice hide[] owls hunt.");
    expect(words.map(say)).toEqual(["mice", "hide", "owls", "hunt."]);
    expect(words[1].gap).toBe(1);
  });

  it("turns the first letter up or down, past an opening quote", () => {
    expect(say(cased(wordsOf('"we left')[0], true))).toBe('"We');
    expect(say(cased(wordsOf("We left")[0], false))).toBe("we");
  });

  it("knows after which words a mark goes", () => {
    const { words, after } = placesOf("The violin^ a gift^ was old.");
    expect(words.map(say)).toEqual(["The", "violin", "a", "gift", "was", "old."]);
    expect(after).toEqual([1, 3]);
  });

  it("cuts a sentence into what can be tapped, and keeps what stands outside the braces", () => {
    const pieces = piecesOf("She likes hiking and {to read}.");
    expect(pieces.map((p) => p.words.map(say).join(" "))).toEqual([
      "She",
      "likes",
      "hiking",
      "and",
      "to read.",
    ]);
    expect(pieces.map((p) => p.right)).toEqual([false, false, false, false, true]);
    expect(pieces[4].tail).toBe(".");
  });

  it("taps whole pieces when the text is cut into them", () => {
    const pieces = piecesOf("My neighbor / {, a pilot,} / wakes at five.");
    expect(pieces.map((p) => p.right)).toEqual([false, true, false]);
    expect(pieces[1].words.map(say)).toEqual([",", "a", "pilot,"]);
  });

  it("mixes the same way each time, never into the order it came in, and loses nothing", () => {
    for (let n = 2; n < 8; n++)
      for (const seed of ["a", "b", "tiles", "x + y"]) {
        const order = mixed(n, seed);
        expect(order).toEqual(mixed(n, seed));
        expect([...order].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(order.some((v, i) => v !== i)).toBe(true);
      }
  });
});

it("puts the right one of two choices first as often as second", () => {
  const first = Array.from({ length: 200 }, (_, i) => scattered(2, `line ${i},wrong ${i}`)[0]);
  const n = first.filter((at) => at === 0).length;
  // it was second every time: a student only had to press the second button (found 2027-01-01)
  expect(n).toBeGreaterThan(70);
  expect(n).toBeLessThan(130);
});
