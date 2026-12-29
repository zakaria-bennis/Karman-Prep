import { describe, expect, it } from "vitest";
import { asMath, placeOf, stemLine } from "./math-line";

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

describe("what a mark on a figure stands at", () => {
  it("is read as letters, or as places on the picture where the corners have none", () => {
    const left = { x: 40, y: 355, label: null };
    const right = { x: 400, y: 355, label: null };
    expect(placeOf("A")).toBe("A");
    expect(placeOf(["A", "B"])).toBe("AB");
    expect(placeOf(left)).toBe("(40, 355)");
    expect(placeOf([left, right])).toBe("(40, 355) to (400, 355)");
    expect(placeOf({ label: "C" })).toBe("C");
    expect(placeOf(null)).toBe("?");
    expect(placeOf(undefined)).toBe("?");
  });
});
