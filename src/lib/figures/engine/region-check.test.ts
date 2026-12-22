import { describe, expect, it } from "vitest";
import { checkRegions, readLinear, readRelations } from "./region-check";
import { sampleSpec } from "../../../../scripts/figures/sample-functions";
import type { FigureSpec } from "./spec";

const plane = (latex: string, dashed: boolean, from: [number, number], to: [number, number]) =>
  sampleSpec({
    type: "plane",
    version: "figure-spec/1",
    frame: { x: [-8, 8], y: [-8, 8], step: 1, arrows: true, xLabel: "x", yLabel: "y" },
    marks: dashed ? [{ kind: "hidden_dashed", on: ["l"] }] : [],
    labels: [],
    parts: [
      { id: "A", kind: "point", x: from[0], y: from[1] },
      { id: "B", kind: "point", x: to[0], y: to[1] },
      { id: "l", kind: "line", from: "A", to: "B" },
      { id: "R", kind: "region", latex, boundary: ["l"] },
    ],
  } as FigureSpec);

describe("readLinear", () => {
  it("reads fractions, implied products and the minus sign", () => {
    expect(readLinear("-\\frac{1}{3}x-12")).toEqual({ a: -1 / 3, b: 0, c: -12 });
    expect(readLinear("5y+3x")).toEqual({ a: 3, b: 5, c: 0 });
    expect(readLinear("2(x − 1)")).toEqual({ a: 2, b: 0, c: -2 });
  });
  it("reads a system and a chain", () => {
    expect(readRelations("y<x-5, y\\le -3x+7")).toHaveLength(2);
    expect(readRelations("-1 < y \\le 3")).toHaveLength(2);
  });
});

describe("checkRegions", () => {
  it("passes a region shaded on the right side, its strict edge dashed", () => {
    expect(checkRegions(plane("y>-2x+13", true, [3, 7], [4, 5]), true)).toEqual([]);
  });
  it("finds shading on the wrong side", () => {
    const spec = plane("y\\ge -2x+13", false, [3, 7], [4, 5]);
    const other = plane("y\\le -2x+13", false, [3, 7], [4, 5]);
    const region = spec.parts.find((p) => p.kind === "region")!;
    const flipped = other.parts.find((p) => p.kind === "region")!;
    if (region.kind === "region" && flipped.kind === "region") region.samples = flipped.samples;
    expect(checkRegions(spec, true)[0].problem).toMatch(/wrong side/);
  });
  it("finds an edge that is not the inequality's line, and a solid strict edge", () => {
    expect(checkRegions(plane("y\\ge -2x+13", false, [3, 6], [4, 5]), true)[0].problem).toMatch(
      /not the edge/
    );
    expect(checkRegions(plane("y>-2x+13", false, [3, 7], [4, 5]), true)[0].problem).toMatch(
      /should be dashed/
    );
  });
});
