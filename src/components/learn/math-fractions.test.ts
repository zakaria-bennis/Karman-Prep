// Division drawn as a stacked fraction (math-fractions.ts). Every question here is invented.
import { describe, expect, it } from "vitest";
import { processLatex, slashesDrawn, stackFractions } from "./math-fractions";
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
      "If [\\frac{2-w}{5} - 31 = \\frac{4(2-w)}{11}], what is the value of [4 - 2w]?"
    );
  });
});

describe("a slash stays when top or bottom cannot be told for certain", () => {
  it.each([
    ["number before a letter below: 1/(3k) or (1/3)k?", "1/3k"],
    ["two slashes in a row", "p/q/r"],
    ["a function before the top: sin(x/2) or (sin x)/2?", "\\sin w/2"],
    ["a call below: g(t) is not one thing for certain", "f(t)/g(t)"],
    ["a mixed number keeps its whole part", "3 4/5"],
    ["letters written onto the bottom", "6m / kn = 12"],
  ])("%s", (_why, latex) => {
    const r = processLatex(latex);
    if (latex === "3 4/5") expect(r.latex).toBe("3 \\frac{4}{5}");
    else {
      expect(r.latex).toBe(latex);
      expect(r.left).toBeGreaterThan(0);
    }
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
      "About [\\frac{2}{3}] of the jars are full.",
    ],
    ["an equation in words", "If n/4 = 6, what is n?", "If [\\frac{n}{4} = 6], what is n?"],
    ["π", "The angle is π/6 radians.", "The angle is [\\frac{\\pi}{6}] radians."],
    ["a square", "What is the value of k² / 20?", "What is the value of [\\frac{k^{2}}{20}]?"],
    ["two brackets on top", "so v = (u + 2)(u − 4)/7.", "so [v = \\frac{(u + 2)(u - 4)}{7}]."],
    ["lowered marks", "the ratio y₃/y₂ is", "the ratio [\\frac{y_{3}}{y_{2}}] is"],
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
