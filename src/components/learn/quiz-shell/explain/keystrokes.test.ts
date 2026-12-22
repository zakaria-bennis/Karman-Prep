import { describe, expect, it } from "vitest";
import { keystrokes } from "./keystrokes";

describe("keystrokes: a line of math as a hand types it", () => {
  it("adds one key at a time", () => {
    expect(keystrokes("y=2x-1")).toEqual(["y", "y=", "y=2", "y=2x", "y=2x-", "y=2x-1"]);
  });

  it("types a fraction, a root, a power and a pair of brackets whole", () => {
    expect(keystrokes("\\frac{1}{2}x")).toEqual(["\\frac{1}{2}", "\\frac{1}{2}x"]);
    expect(keystrokes("\\sqrt[3]{8}+1")).toEqual([
      "\\sqrt[3]{8}",
      "\\sqrt[3]{8}+",
      "\\sqrt[3]{8}+1",
    ]);
    expect(keystrokes("x^{2}+y_1")).toEqual(["x^{2}", "x^{2}+", "x^{2}+y_1"]);
    expect(keystrokes("2\\left(x+3\\right)^2")).toEqual(["2", "2\\left(x+3\\right)^2"]);
  });

  it("never leaves a bracket open, and always ends on the whole line", () => {
    const line = "f\\left(x\\right)=\\frac{x^{2}-4}{\\sqrt{x+1}}\\cdot 3";
    const all = keystrokes(line);
    expect(all.at(-1)).toBe(line);
    for (const s of all) {
      expect((s.match(/\{/g) ?? []).length).toBe((s.match(/\}/g) ?? []).length);
      expect((s.match(/\\left/g) ?? []).length).toBe((s.match(/\\right/g) ?? []).length);
    }
  });
});
