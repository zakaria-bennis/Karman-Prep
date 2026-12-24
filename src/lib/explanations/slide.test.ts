import { describe, expect, it } from "vitest";
import { slideFrom, sliderAt, slideWaits } from "./slide";

const slider = { min: -20, max: 0, step: 1 };
const lines = [{ line: "y=kx" }, { line: "k=-5", slider }, { slide: -8 }, { slide: -7 }];

describe("a slider in the walk", () => {
  it("is a letter with a value inside its two ends", () => {
    expect(sliderAt(lines, 1)).toEqual({ name: "k", from: -5, step: 1 });
    expect(sliderAt(lines, 0)).toBeNull();
    expect(sliderAt([{ line: "k=5", slider }], 0)).toBeNull();
  });
  it("goes through every integer on the way", () => {
    expect(slideFrom(lines, 2).map((s) => s.latex)).toEqual(["k=-6", "k=-7", "k=-8"]);
    expect(slideFrom(lines, 3)).toEqual([{ row: 1, latex: "k=-7" }]);
  });
  it("is dragged over a long way and slows down at the end", () => {
    expect(slideWaits(2)).toEqual([650, 650]);
    const waits = slideWaits(39);
    expect(waits.slice(-3)).toEqual([650, 650, 650]);
    expect(waits.reduce((a, b) => a + b)).toBeLessThan(6000);
  });
  it("moves nothing to a place its steps never reach", () => {
    expect(slideFrom([lines[1], { slide: -6.5 }], 1)).toEqual([]);
    expect(slideFrom([lines[1], { slide: -30 }], 1)).toEqual([]);
    expect(slideFrom([{ line: "y=2x" }, { slide: 3 }], 1)).toEqual([]);
  });
});
