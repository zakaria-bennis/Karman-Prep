import { describe, expect, it } from "vitest";
import { equationLineLatex, plainEquationLatex, splitEquationLines } from "./equation-lines";
import { splitMathText } from "./math-segments";

describe("plainEquationLatex", () => {
  it("reads a plain-text function line as math", () => {
    expect(plainEquationLatex("g(x) = (x + 17)(t − x)")).toBe("g(x) = (x + 17)(t - x)");
  });

  it("turns superscripts, roots, thousands commas and powers into LaTeX", () => {
    expect(plainEquationLatex("f(x) = 11x¹⁰ + 2x⁸")).toBe("f(x) = 11x^{10} + 2x^{8}");
    expect(plainEquationLatex("x² = 2,601")).toBe("x^{2} = 2{,}601");
    expect(plainEquationLatex("y = √(x + 4)")).toBe("y = \\sqrt{x + 4}");
    expect(plainEquationLatex("f(x) = 3(2)^(x/4)")).toBe("f(x) = 3(2)^{x/4}");
    expect(plainEquationLatex("y ≥ 45")).toBe("y \\ge 45");
  });

  it("leaves prose, labels and cut-off sentences alone", () => {
    expect(plainEquationLatex("The value of x is 5 = y")).toBeNull();
    expect(plainEquationLatex("I. 12x + 10.5y = 7.5")).toBeNull();
    expect(plainEquationLatex("x =")).toBeNull();
    expect(plainEquationLatex("where y = 3x,")).toBeNull();
    expect(plainEquationLatex("12x + 30y")).toBeNull();
  });
});

describe("equationLineLatex", () => {
  it("takes an explicit math span that fills its line", () => {
    expect(equationLineLatex("\\(y = 5x + 7\\)")).toBe("y = 5x + 7");
    expect(equationLineLatex("$3x + 6y = 17$")).toBe("3x + 6y = 17");
  });

  it("keeps a reviewed serialized line's LaTeX", () => {
    expect(equationLineLatex("f(x) = −3^x + 5")).toBe("f(x) = -3^{x} + 5");
  });

  it("never takes a sentence holding math", () => {
    expect(equationLineLatex("The function is \\(f(x) = x\\).")).toBeNull();
  });
});

describe("splitEquationLines", () => {
  it("cuts the equation line out with its line breaks", () => {
    expect(
      splitEquationLines("g(x) = (x + 17)(t − x)\nThe function g is shown.", true, true)
    ).toEqual([
      { kind: "line", latex: "g(x) = (x + 17)(t - x)" },
      { kind: "text", value: "The function g is shown." },
    ]);
    expect(splitEquationLines("A system:\nx + 4y = 2\nx − 4y = 8\nWhat is x?", true, true)).toEqual(
      [
        { kind: "text", value: "A system:" },
        { kind: "line", latex: "x + 4y = 2" },
        { kind: "line", latex: "x - 4y = 8" },
        { kind: "text", value: "What is x?" },
      ]
    );
  });

  it("counts a first or last line only when it is a whole line of the stem", () => {
    expect(splitEquationLines("y = 2x\nmore", false, true)).toEqual([
      { kind: "text", value: "y = 2x\nmore" },
    ]);
  });

  it("never cuts a line out of a math span that runs over several lines", () => {
    const text = "Solve \\(\nx = 2\n\\) now.";
    expect(splitEquationLines(text, true, true)).toEqual([{ kind: "text", value: text }]);
  });
});

describe("splitMathText with equation lines", () => {
  it("makes equation lines blocks only when asked (stems, never choices)", () => {
    const text = "y = 3x + 2\nWhat is the slope?";
    expect(splitMathText(text, true, true, true).some((s) => s.kind === "block")).toBe(false);
    expect(splitMathText(text, true, true, true, true)[0]).toEqual({
      kind: "block",
      latex: "y = 3x + 2",
    });
  });
});
