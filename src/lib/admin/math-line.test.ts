import { describe, expect, it } from "vitest";
import { asMath, stemLine } from "./math-line";

describe("a question's words on one line", () => {
  it("keeps the whole of a long formula, on the line", () => {
    const formula = "$\\frac{" + "x + ".repeat(60) + "1}{2}$";
    expect(stemLine("What is\n\n$" + formula + "$ ?")).toBe("What is " + formula + " ?");
    expect(stemLine(null)).toBe("");
  });
});

describe("a value read off a figure", () => {
  it("is marked as math only when it is written in math code and is not marked yet", () => {
    expect(asMath("30^\\circ")).toBe("$30^\\circ$");
    expect(asMath("$30^\\circ$")).toBe("$30^\\circ$");
    expect(asMath("\\(x\\)")).toBe("\\(x\\)");
    expect(asMath("45")).toBe("45");
  });
});
