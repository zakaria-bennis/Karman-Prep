/*
 * func.graph-read: a flat piece of the graph never lies on the x-axis, where the axis line would
 * hide it, and "2f(a) - f(b)" is worked out with brackets around f(a).
 */
import { describe, expect, it } from "vitest";
import { buildItem, isItem, type BuildFailure } from "./core/build";
import type { MathItem } from "./core/types";
import { templateById } from "./registry";

const template = templateById("func.graph-read")!;
const items = Array.from({ length: 1500 }, (_, i): MathItem | BuildFailure =>
  buildItem(template, i + 1)
).filter(isItem);

function corners(item: MathItem): [number, number][] {
  const figure = item.figure as unknown as {
    parts: { kind: string; samples: [number, number][][] }[];
  };
  return figure.parts.find((p) => p.kind === "function")!.samples[0];
}

describe("func.graph-read", () => {
  it("never draws a flat piece on the x-axis", () => {
    const hidden = items.filter((item) => {
      const pts = corners(item);
      return pts.slice(1).some(([, y], i) => y === 0 && pts[i][1] === 0);
    });
    expect(hidden.map((item) => item.seed)).toEqual([]);
  });

  it("still draws flat pieces off the axis", () => {
    const flat = items.filter((item) => {
      const pts = corners(item);
      return pts.slice(1).some(([, y], i) => y === pts[i][1]);
    });
    expect(flat.length).toBeGreaterThan(100);
  });

  it("writes twice a value with brackets", () => {
    const works = items.flatMap((item) => {
      const line = item.explanation.match(/Combine them: \$([^$]+)\$/);
      return line && /value of \$2/.test(item.stem) ? [line[1]] : [];
    });
    expect(works.length).toBeGreaterThan(50);
    for (const work of works) expect(work).toMatch(/^2\(-?\d+\) - (\d+|\(-\d+\)) = -?\d+$/);
  });
});
