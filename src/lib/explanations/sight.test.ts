import { describe, expect, it } from "vitest";
import { drawsCircle, evenUnits, pointsIn, sightAt } from "./sight";

const cross = (why: string) => [{ why: "Every way to have 170 boxes." }, { why }];

describe("where the walk's calculator looks", () => {
  it("opens on a point its words read off, with both axes in sight", () => {
    const s = sightAt(cross("Read where they cross, \\((80, 90)\\)."), 1)!;
    expect(s.left).toBeLessThan(0);
    expect(s.bottom).toBeLessThan(0);
    expect(s.right).toBeGreaterThan(90);
    expect(s.top).toBeGreaterThan(100);
  });
  it("knows the graph is low: (4, 8) needs a move and (4, -2) does not", () => {
    expect(sightAt(cross("They cross at (4, 8)."), 1)!.top).toBeGreaterThan(8);
    expect(sightAt(cross("They cross at (4, -2)."), 1)).toBeNull();
    expect(sightAt(cross("They cross at (4, \u22128)."), 1)!.bottom).toBeLessThan(-8);
  });
  it("does what a line says before what it works out, and nothing before the first line", () => {
    const view = { left: 0, right: 50, bottom: 0, top: 50 };
    const lines = [{ why: "First.", view }, { why: "They cross at (80, 90)." }];
    expect(sightAt(lines, 2)).toBe(view);
    expect(sightAt(lines, 0)).toBeNull();
  });
  it("takes no list of numbers or words in brackets for a point", () => {
    expect(pointsIn([{ why: "It rises (by 3, then 5) from (1, 2, 3) to (x, 4)." }])).toEqual([]);
  });
});

describe("a circle on the calculator", () => {
  it("is known by its two squares", () => {
    for (const round of ["x^{2}+(y-2)^{2}=36", "169=(x+4)^{2}+(y-9)^{2}"])
      expect(drawsCircle(round)).toBe(true);
    for (const not of ["y=x^{2}+3", "3x+4y=1", null]) expect(drawsCircle(not)).toBe(false);
  });
  it("gets a view with even units that hides nothing", () => {
    const view = evenUnits(
      { left: -24, right: 24, bottom: -10, top: 10 },
      { width: 400, height: 100 }
    );
    expect(view).toEqual({ left: -40, right: 40, bottom: -10, top: 10 });
  });
});
