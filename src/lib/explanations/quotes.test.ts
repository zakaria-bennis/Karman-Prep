import { describe, expect, it } from "vitest";
import { findQuote } from "./quotes";

const found = (text: string, quote: string) =>
  findQuote(text, quote)?.map((s) => text.slice(s.start, s.end)) ?? null;

describe("finding a quote where it stands", () => {
  it("takes whole words only", () => {
    expect(found("The mapmaker drew a map.", "map")).toEqual(["map"]);
    expect(found("The mapmaker left.", "map")).toBeNull();
    expect(found("The value is 24.", "4")).toBeNull();
  });
  it("finds a power as it is stored and as the page draws it", () => {
    expect(found("the value of $8x^2$?", "the value of \u2026 8x^2")).toEqual([
      "the value of",
      "8x^2",
    ]);
    expect(found("the value of 8x2?", "the value of \u2026 8x^2")).toEqual(["the value of", "8x2"]);
  });
  it("takes a prime with its letter: V\u2032 is another point than V", () => {
    expect(found("of angle V\u2032?", "V")).toEqual(["V\u2032"]);
    expect(found("length of S\u2032T\u2032?", "S\u2032T")).toEqual(["S\u2032T\u2032"]);
  });
  it("starts on a minus sign, also right after a word", () => {
    expect(found("the value of \u22123x is", "-3x")).toEqual(["\u22123x"]);
    expect(found("y \u2265 \u22123x + 6", "-3x")).toEqual(["\u22123x"]);
  });
  it("finds typeset math, whose spaces are not letters", () => {
    expect(found("(sin24\u2218)(cos66\u2218)", "sin 24°")).toEqual(["sin24\u2218"]);
    expect(found("where 2a+b=9 holds", "2a + b = 9")).toEqual(["2a+b=9"]);
  });
  it("never joins words of prose that a space keeps apart", () => {
    expect(found("The light house stood.", "lighthouse")).toBeNull();
    expect(found("He can not go.", "cannot")).toBeNull();
  });
  it("reads a degree sign as math writes it", () => {
    expect(found(String.raw`$(\cos 66^\circ)^2$`, "cos 66°")).not.toBeNull();
    expect(found(String.raw`$(\sin 24^{\circ})$`, "sin 24°")).not.toBeNull();
    expect(found(String.raw`$(\cos 66^\circ)^2$`, "cos 6°")).toBeNull();
  });
  it("takes the angle sign, and the mark that closes a quotation", () => {
    const words = (text: string, quote: string) =>
      findQuote(text, quote)?.map((s) => text.slice(s.start, s.end));
    expect(words("measure of ∠S is 140", "S")).toEqual(["∠S"]);
    expect(words("by “changing their minds” often", "by “changing their minds”")).toEqual([
      "by “changing their minds”",
    ]);
    expect(words("said “yes” often", "yes")).toEqual(["yes"]);
  });
});

it("lights the piece beside the next one, not the first like it", () => {
  const text = "p(x) is the size of the population x years after 1998";
  expect(findQuote(text, "x … years after")![0].start).toBe(text.indexOf("x years"));
});

it("finds a percent that is stored as math", () => {
  expect(found("about $68\\%$ of them", "68%")).toEqual(["68\\%"]);
});

it("takes the apostrophe that ends a plural owner, and no closing mark", () => {
  const lit = (text: string, quote: string) =>
    findQuote(text, quote)?.map((s) => text.slice(s.start, s.end));
  expect(lit("by the grains’ physical properties", "grains'")).toEqual(["grains’"]);
  expect(lit("the word ‘grains’ here", "grains")).toEqual(["grains"]);
});

it("takes in the mark that opens a quotation closed inside the words", () => {
  const text = "She calls them “implicit vestiges” of an older city.";
  const at = findQuote(text, "“implicit vestiges” of an older city")!;
  expect(text.slice(at[0].start, at[0].end)).toBe("“implicit vestiges” of an older city");
});

it("takes in the period and the mark that close a quotation opened inside the words", () => {
  const text = "The authors call the cost “non-negligible for the GSP.” Others disagree.";
  const [at] = findQuote(text, "the cost “non-negligible for the GSP")!;
  expect(text.slice(at.start, at.end)).toBe("the cost “non-negligible for the GSP.”");
});
