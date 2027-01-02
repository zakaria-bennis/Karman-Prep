// The mathematics on the first page is read by tutors: it has to be right, and every point has to have a place to go.
import { describe, expect, it } from "vitest";
import { figures, fill, pair } from "./figures";

const all = figures();
describe("the figures of light", () => {
  it("says what is true", () => {
    expect(all.map((f) => f.says)).toEqual([
      ["60°", "30°", "x", "x√3", "2x"],
      ["45°", "45°", "x", "x", "x√2"],
      ["x = (−b ± √(b² − 4ac)) / 2a"],
      ["2/3 ÷ 4/5"],
      ["2/3 × 5/4"],
      ["The rain stopped; we went out."],
    ]);
    // keep, change, flip gives the same number
    expect((2 / 3) * (5 / 4)).toBeCloseTo(2 / 3 / (4 / 5));
  });
  it("gives every point one place of its own in the next figure", () => {
    const made = all.map((f) => fill(f, 2000));
    made.forEach((from, i) => {
      const to = pair(from, made[(i + 1) % made.length]);
      expect(new Set(to).size).toBe(2000);
    });
  });
  it("keeps the first fraction where it is, and trades the places of the second", () => {
    const [a, b] = [fill(all[3], 4000), fill(all[4], 4000)];
    const to = pair(a, b);
    const mean = (role: string, f: typeof a, at: (i: number) => number) => {
      const l = a.role.flatMap((r, i) => (r === role ? [f.at[at(i) * 4 + 1]] : []));
      return l.reduce((x, y) => x + y, 0) / l.length;
    };
    const moves = (role: string) => mean(role, b, (i) => to[i]) - mean(role, a, (i) => i);
    expect(Math.abs(moves("first 2"))).toBeLessThan(0.03);
    expect(moves("second 4")).toBeLessThan(-0.3);
    expect(moves("second 5")).toBeGreaterThan(0.3);
  });
});
