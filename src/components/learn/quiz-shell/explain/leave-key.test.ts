import { describe, expect, it } from "vitest";
import { leaveNote, toLeave } from "./leave-key";

describe("toLeave: what only the right arrow key leaves", () => {
  it("names a fraction, a root or an exponent that the line goes on after", () => {
    expect(toLeave("\\frac{1}{6}+23")).toEqual(["fraction"]);
    expect(toLeave("12\\sqrt{14^{2}+3^{2}}+6")).toEqual(["root", "exponent"]);
    expect(toLeave("x^2-5x")).toEqual(["exponent"]);
    expect(toLeave("\\sqrt[3]{8}\\cdot2")).toEqual(["root"]);
    expect(toLeave("\\left(\\tfrac{1}{2}\\right)^{3}")).toEqual(["fraction"]);
  });

  it("says nothing when the line ends there", () => {
    expect(toLeave("5+\\frac{1}{6}")).toEqual([]);
    expect(toLeave("3\\sqrt{x+1} ")).toEqual([]);
    expect(toLeave("\\sqrt{x^{2}}")).toEqual([]);
    expect(toLeave("y=2x+3")).toEqual([]);
  });

  it("knows the signs that leave an exponent by themselves", () => {
    expect(toLeave("x^{2}=16")).toEqual([]);
    expect(toLeave("b^{2}\\sim9")).toEqual([]);
    expect(toLeave("x^{2}\\le4")).toEqual([]);
    expect(toLeave("\\frac{x}{2}=4")).toEqual(["fraction"]);
  });

  it("counts the top of a fraction, which has to be left too", () => {
    expect(toLeave("\\frac{x^{2}}{3}")).toEqual(["exponent"]);
  });
});

describe("leaveNote: one sentence in a walk", () => {
  const said = (line: string, why = "Add the two numbers.") => ({ line, why });

  it("stands at the first line that needs the key, and only there", () => {
    const lines = [said("5+2"), said("\\frac{1}{6}+23"), said("\\frac{1}{3}+2")];
    expect(lines.map((_, i) => leaveNote(lines, i))).toEqual([
      null,
      "Press the right arrow key to leave the fraction.",
      null,
    ]);
  });

  it("names all of them in one sentence", () => {
    expect(leaveNote([said("\\sqrt{3^{2}+1}+\\frac{1}{2}x")], 0)).toBe(
      "Press the right arrow key to leave the root, the exponent, or the fraction."
    );
  });

  it("is left out when the explanation names the key itself", () => {
    const own = "After the 6, press the right arrow key to leave the denominator.";
    expect(leaveNote([said("\\frac{1}{6}+23", own)], 0)).toBeNull();
  });
});
