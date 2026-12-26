// Division drawn as a stacked fraction (math-fractions.ts). Every question here is invented.
import { describe, expect, it } from "vitest";
import {
  fullSizeFractions,
  processLatex,
  slashesDrawn,
  stackFractions,
  stackSegments,
} from "./math-fractions";
import { splitMathText, type MathSegment } from "./math-segments";

const shown = (segments: MathSegment[]) =>
  segments.map((s) => (s.kind === "text" ? s.value : `[${s.latex}]`)).join("");
/** A math stem as the quiz draws it. */
const stem = (text: string) => shown(splitMathText(text, true, true, true, true));
/** A math explanation or hint (no joining of pieces). */
const words = (text: string) => shown(splitMathText(text, false, true, true, false, false, true));

describe("slashes inside math become stacked fractions", () => {
  it.each([
    ["number over number", "3/8", "\\frac{3}{8}"],
    ["spaces around the slash", "45 / 7", "\\frac{45}{7}"],
    ["a letter over a number", "k/6 = 2", "\\frac{k}{6} = 2"],
    ["a product over a number", "5m/3 + 1", "\\frac{5m}{3} + 1"],
    ["a bracket over a number, brackets dropped", "(2-w)/5 - 31", "\\frac{2-w}{5} - 31"],
    ["a number times a bracket, all on top", "4(2-w)/11", "\\frac{4(2-w)}{11}"],
    ["bracket over bracket", "(p+3)/(p-1)", "\\frac{p+3}{p-1}"],
    ["a power on top", "r^{2}/16", "\\frac{r^{2}}{16}"],
    ["a power below, its brackets kept", "5/(q - 2)^{2}", "\\frac{5}{(q - 2)^{2}}"],
    ["inside an exponent", "6(3)^{t/4}", "6(3)^{\\frac{t}{4}}"],
    ["a minus sign stays in front", "-7/2", "-\\frac{7}{2}"],
    ["a root on top", "\\sqrt{m}/3", "\\frac{\\sqrt{m}}{3}"],
    ["a fraction over a number", "\\frac{1}{4}/2", "\\frac{\\frac{1}{4}}{2}"],
    ["a product with a space, all on top", "0.5 h / g", "\\frac{0.5 h}{g}"],
    ["a thousands comma", "2{,}400/6", "\\frac{2{,}400}{6}"],
    ["two side names", "PQ/QR = 3", "\\frac{PQ}{QR} = 3"],
    ["absolute value on top", "|n|/b - 9", "\\frac{|n|}{b} - 9"],
  ])("%s", (_kind, latex, drawn) => {
    expect(stackFractions(latex)).toBe(drawn);
    expect(slashesDrawn(stackFractions(latex))).toBe(0);
  });

  it("the photographed kind: both fractions, the 7 stays on top", () => {
    expect(stem("If \\((2-w)/5 - 31 = 4(2-w)/11\\), what is the value of \\(4 - 2w\\)?")).toBe(
      "If [\\dfrac{2-w}{5} - 31 = \\dfrac{4(2-w)}{11}], what is the value of [4 - 2w]?"
    );
  });
});

describe("a slash stays when top or bottom cannot be told for certain", () => {
  it.each([
    ["number before a letter below: 1/(3k) or (1/3)k?", "1/3k"],
    ["two slashes in a row", "p/q/r"],
    ["a function before the top: sin(x/2) or (sin x)/2?", "\\sin w/2"],
    ["a call below: g(t) is not one thing for certain", "f(t)/g(t)"],
    ["a mixed number or a product: 3 and 4/5, or 3 times 4/5?", "3 4/5"],
    ["sin without its backslash", "sin w/2"],
    ["letters written onto the bottom", "6m / kn = 12"],
  ])("%s", (_why, latex) => {
    const r = processLatex(latex);
    expect(r.latex).toBe(latex);
    expect(r.left).toBeGreaterThan(0);
  });

  it("units in words stay as written", () => {
    expect(stackFractions("12\\text{ m/s}")).toBe("12\\text{ m/s}");
    expect(stackFractions("\\text{m}/\\text{s}")).toBe("\\text{m}/\\text{s}");
  });

  it("LaTeX it cannot read is left whole", () => {
    expect(processLatex("(1/2")).toEqual({ latex: "(1/2", made: 0, left: 0, unread: 1 });
  });
});

describe("plain-word fractions in a math question", () => {
  it.each([
    [
      "a fraction of something",
      "About 2/3 of the jars are full.",
      "About [\\dfrac{2}{3}] of the jars are full.",
    ],
    ["an equation in words", "If n/4 = 6, what is n?", "If [\\dfrac{n}{4} = 6], what is n?"],
    ["π", "The angle is π/6 radians.", "The angle is [\\dfrac{\\pi}{6}] radians."],
    ["a square", "What is the value of k² / 20?", "What is the value of [\\dfrac{k^{2}}{20}]?"],
    ["two brackets on top", "so v = (u + 2)(u − 4)/7.", "so [v = \\dfrac{(u + 2)(u - 4)}{7}]."],
    ["lowered marks", "the ratio y₃/y₂ is", "the ratio [\\dfrac{y_{3}}{y_{2}}] is"],
  ])("%s", (_kind, text, drawn) => {
    expect(stem(text)).toBe(drawn);
  });

  it("a power with a fractional exponent", () => {
    expect(words("Tip: in cd^(t/5) the factor d")).toBe("Tip: in [cd^{\\frac{t}{5}}] the factor d");
  });

  it.each([
    ["a rate in units", "The car went 60 km/h for 3 hours."],
    ["a unit after a number", "a speed of 12 m/s at the start"],
    ["words", "milligrams per liter (mg/L) and meters/second"],
    ["and/or", "x is even and/or odd"],
    ["a date", "on 4/15/2031 the shop"],
    ["a web address", "see https://example.org/a/b for more"],
    ["what to type in the box", "You can enter it as 2.5 or 5/2."],
    ["typing in a calculator", "Type `y = 3/4x + 1` and look at the graph."],
    ["a power typed in quotes", 'Check it by typing "8^(1/3)" in the calculator.'],
    ["two lone letters with no sign", "w/o a lid"],
    ["open all hours", "The store is open 24/7."],
    ["a mixed number (the calculator reads it as 2 and a half)", "Each board is 2 1/2 feet long."],
    ["a power typed with a caret on a bracket", "Explain g(t) = 9(4)^(t/3) here."],
  ])("%s stays as written", (_kind, text) => {
    expect(words(text)).toBe(text);
  });

  it("reading and writing text is never touched", () => {
    const text = "Roughly 1/2 of the class read the poem; n/4 = 6 is not math here.";
    expect(shown(splitMathText(text, false, true, true))).toBe(text);
  });
});

describe("review of 2026-12-18", () => {
  it.each([
    ["1,500/3 = 500", "\\frac{1{,}500}{3} = 500"],
    ["1,000/2", "\\frac{1{,}000}{2}"],
    ["1{,}200/12", "\\frac{1{,}200}{12}"],
    ["5\\,000/2", "\\frac{5\\,000}{2}"],
  ])("a number with thousands separators is one number: %s", (latex, drawn) => {
    expect(stackFractions(latex)).toBe(drawn);
  });

  it("plain thousands stay whole, and money in front is left as written", () => {
    expect(stem("The 1,500/3 = 500 seats")).toBe("The [\\dfrac{1{,}500}{3} = 500] seats");
    expect(stem("Each pays $1,200/12 a month.")).toBe("Each pays $1,200/12 a month.");
    expect(stackFractions("\\$1{,}200/12")).toBe("\\$1{,}200/12");
  });

  it.each([
    ["x = 4 \\quad y/2 = 3", "x = 4 \\quad \\frac{y}{2} = 3"],
    ["x \\to 1/2", "x \\to \\frac{1}{2}"],
    ["a \\in 1/2", "a \\in \\frac{1}{2}"],
    ["p \\Rightarrow q/2", "p \\Rightarrow \\frac{q}{2}"],
    ["1, \\ldots 1/2", "1, \\ldots \\frac{1}{2}"],
    ["\\displaystyle a/b", "\\displaystyle \\frac{a}{b}"],
    ["n \\cdots 1/2", "n \\cdots \\frac{1}{2}"],
    ["\\{n \\mid n/2 > 1\\}", "\\{n \\mid \\frac{n}{2} > 1\\}"],
    ["A \\cup b/2", "A \\cup \\frac{b}{2}"],
    ["f \\colon x/2", "f \\colon \\frac{x}{2}"],
  ])("a relation, arrow or spacing command ends the top like =: %s", (latex, drawn) => {
    expect(stackFractions(latex)).toBe(drawn);
  });

  it("an unknown command is never part of a side: the slash stays", () => {
    expect(stackFractions("\\widget a/b")).toBe("\\widget a/b");
    expect(stackFractions("a/\\widget")).toBe("a/\\widget");
  });

  it("greek letters are allowed in a side", () => {
    expect(stackFractions("\\theta/2")).toBe("\\frac{\\theta}{2}");
  });

  it.each([
    "Note that 7/2 and 3.5 are examples of ways to enter a correct answer.",
    "Note that \\(7/2\\) and 3.5 are examples of ways to enter a correct answer.",
    "Grid in 9/4 or 2.25.",
  ])("a sentence about entering the answer keeps its slash: %s", (text) => {
    expect(words(text)).not.toContain("frac");
  });

  it("units in brackets stay words", () => {
    expect(words("the speed (m/s) of the cart")).toBe("the speed (m/s) of the cart");
    expect(words("the rate (km/h) at noon")).toBe("the rate (km/h) at noon");
  });

  it("fractions stand full size in the line, small in an exponent or inside another", () => {
    expect(fullSizeFractions("y = \\frac{a}{b} + 2^{\\frac{x}{3}}")).toBe(
      "y = \\dfrac{a}{b} + 2^{\\frac{x}{3}}"
    );
    expect(fullSizeFractions("\\frac{\\frac{1}{2}}{3}")).toBe("\\dfrac{\\frac{1}{2}}{3}");
    expect(fullSizeFractions("e^\\frac{1}{2}")).toBe("e^\\frac{1}{2}");
  });
});

it("keeps the slash of what is typed, and draws a stored fraction full size beside it", () => {
  const [, stored, , slash] = stackSegments([
    { kind: "text", value: "The value is " },
    { kind: "inline", latex: "\\frac{3}{4}" },
    { kind: "text", value: ", which you can type as " },
    { kind: "inline", latex: "3/4" },
  ]);
  expect(stored).toMatchObject({ latex: "\\dfrac{3}{4}" });
  expect(slash).toMatchObject({ latex: "3/4" });
});
