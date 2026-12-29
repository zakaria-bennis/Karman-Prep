import { describe, expect, it } from "vitest";
import { printedLength, mathOf, onlyMarksDiffer, shortMath } from "./choice-words";
import { opening } from "./choice-quote";

describe("a choice brought up again", () => {
  it("knows when only the marks differ", () => {
    expect(onlyMarksDiffer(["fall: when", "fall, when", "fall when", "fall. When"])).toBe(true);
    expect(onlyMarksDiffer(["century yet,", "century,", "century", "century, yet"])).toBe(true);
    expect(onlyMarksDiffer(["was", "were", "are", "have been"])).toBe(false);
    // a minus sign is no punctuation
    expect(onlyMarksDiffer(["$-4$", "$4$", "$7$", "$8$"])).toBe(false);
  });
  it("prints words of a math choice as math", () => {
    expect(mathOf("- 2p", "$1.90 - 2p = 9.60$")).toBe("-2p");
    expect(mathOf("cos 66°", "$(\\cos 66^\\circ)^2$")).toBe("\\cos  66^\\circ ");
    expect(mathOf("I", "I and II only")).toBeNull();
    expect(mathOf("the sum", "$x$")).toBeNull();
  });
});

it("sets math that stands inside a sentence as math", () => {
  expect(mathOf("x+6", "The first line is $y = x+6$ and the second is $y = 2x$.")).toBe("x+6");
  expect(mathOf("the first", "The first line is $y = x+6$.")).toBeNull();
});

it("prints a math choice whole when it is quoted in pieces", () => {
  expect(mathOf("5x - ... 5x +", "$\\frac{5x-1}{5x+2}$")).toBe("\\frac{5x-1}{5x+2}");
});

it("knows a year with a mark after it from a number", () => {
  expect(onlyMarksDiffer(["2004;", "2004,", "2004", "2004—"])).toBe(true);
  expect(onlyMarksDiffer(["1714,", "1714", "1714;", "1714:"])).toBe(true);
  expect(onlyMarksDiffer(["3", "-3", "1", "2"])).toBe(false);
  expect(onlyMarksDiffer(["1.5", "15", "2", "3"])).toBe(false);
});

it("reads a title in italics as words, not as math", () => {
  const title = ["<i>Gothic</i>—", "<i>Gothic</i>", "<i>Gothic</i>,", "<i>Gothic</i>;"];
  expect(onlyMarksDiffer(title)).toBe(true);
  expect(onlyMarksDiffer(["x < 3", "x > 3", "x ≤ 3", "x ≥ 3"])).toBe(false);
});

it("sees a minus sign wherever it stands", () => {
  expect(onlyMarksDiffer(["(6)(4)", "(7)(3)", "(-7)(3)", "(-3)(13)"])).toBe(false);
  expect(onlyMarksDiffer(["mid-1914,", "mid-1914", "mid-1914;", "mid-1914:"])).toBe(true);
});

it("knows a short choice that is all math", () => {
  expect(shortMath("y = 5x + 2")).toBe(true);
  expect(shortMath("\\(\\frac{3x-21}{(x-8)^{2}}\\)")).toBe(true);
  expect(shortMath("−12 and 3")).toBe(true);
  expect(shortMath("I, II, and III")).toBe(true);
  expect(shortMath("x < w")).toBe(true);
  expect(shortMath("<i>It</i> is")).toBe(false);
  // three letters side by side in math are a product, not a word
  expect(shortMath("$\\frac{prs}{rs+ps+pr}$")).toBe(true);
  expect(shortMath("$12\\text{ feet}$")).toBe(false);
  expect(shortMath("The value of c is 7.")).toBe(false);
  expect(shortMath("United States, led")).toBe(false);
});

it("knows punctuation among words that hold a number", () => {
  expect(
    onlyMarksDiffer([
      "length (30 km), slip rate (0.2 mm/yr),",
      "length, (30 km); slip rate, (0.2 mm/yr);",
      "length",
      "slip",
    ])
  ).toBe(true);
});

it("knows that only the apostrophe is in question", () => {
  expect(onlyMarksDiffer(["there", "it's", "their", "they're"])).toBe(true);
  expect(onlyMarksDiffer(["was", "were", "is", "has been"])).toBe(false);
});

it("knows Roman numerals from words", () => {
  expect(onlyMarksDiffer(["I only", "II only", "I and II", "Neither I nor II"])).toBe(true);
});

it("knows a tested apostrophe from a phrase that has one", () => {
  expect(onlyMarksDiffer(["they're", "their", "there", "it's"])).toBe(true);
  expect(onlyMarksDiffer(["whose", "who's", "that", "which"])).toBe(true);
  expect(onlyMarksDiffer(["What’s more,", "However,", "For example,", "In addition,"])).toBe(false);
  expect(onlyMarksDiffer(["That’s why", "Similarly,", "Still,", "Likewise,"])).toBe(false);
});

it("counts no command of the math as a word of the choice", () => {
  const system = (a: string, b: string) => `$\\begin{cases} x ${a} 3 \\\\ y ${b} 5 \\end{cases}$`;
  const four = [system("<", ">"), system("<", "<"), system(">", "<"), system(">", ">")];
  expect(onlyMarksDiffer(four)).toBe(false);
});

describe("the opening of a long choice", () => {
  it("does not stop right before an unless", () => {
    const claim =
      "Nobody can tell whether the network of threads is what carries the sugar in any given forest unless every other path has been ruled out.";
    expect(opening(claim)).toMatch(/given forest unless\b.*…$/);
  });
  const long =
    "Both texts suggest that people act together when they are reminded of a shared cause.";
  it("ends between two words, with dots, and not on a loose one", () => {
    expect(opening(long, 48)).toBe("Both texts suggest that people act together\u00a0…");
  });
  it("does not count the marks of italics, which are not printed", () => {
    expect(printedLength("<i>Gothic</i> and [[i]]Vertigo[[/i]]")).toBe("Gothic and Vertigo".length);
    expect(printedLength("x < 3")).toBe(5);
  });
  it("leaves a choice alone that is hardly longer", () => {
    expect(opening("The author names a bird.")).toBe("The author names a bird.");
  });
  it("never cuts inside a piece of math or a tag", () => {
    const math =
      "The number of students who chose the first plan is \\(3x + 4y + 5z\\) at the end of the whole year";
    expect(opening(math, 52)).toBe(
      "The number of students who chose the first plan is \\(3x + 4y + 5z\\)\u00a0…"
    );
    const title =
      "The critic praises the many songs of the film <i>A Night at the Lake</i> and of its long sequel";
    expect(opening(title, 48)).toBe(
      "The critic praises the many songs of the film <i>A Night at the Lake</i>\u00a0…"
    );
  });
});
