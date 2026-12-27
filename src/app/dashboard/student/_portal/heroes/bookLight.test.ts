// The book's shape and light are made by scripts/art/library/book.py; these are the promises the live book leans on.
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { arch, FOLD, shapeFrom, T } from "./bookLight";

const file = (name: string) => {
  const b = readFileSync(`public/library/${name}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

it("draws a page from the fold, up over the swell, down to the edge of its block", () => {
  expect(arch(0)).toBe(0);
  expect(arch(0.2)).toBeGreaterThan(arch(1));
  expect(FOLD + arch(1)).toBeCloseTo(0.04 + T, 1);
});

it.each(["left", "right"])(
  "reads the %s half of the binding, on its own side of the spine",
  (side) => {
    const geo = shapeFrom(file(`book-${side}.bin`));
    const points = geo.attributes.position.count;
    const index = geo.index!;
    expect(points).toBeGreaterThan(1000);
    expect(Math.max(...Array.from(index.array))).toBeLessThan(points);
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!;
    const outer = side === "left" ? -min.x : max.x;
    const inner = side === "left" ? max.x : -min.x;
    expect(outer).toBeCloseTo(1.71, 1);
    expect(inner).toBeLessThan(0.05);
  }
);

it("has every picture the two halves of the Library ask for", () => {
  for (const name of [
    "observatory-moon",
    "observatory-lamp",
    "book-page-left",
    "book-page-right",
    "book-body-left",
    "book-body-right",
  ])
    expect(existsSync(`public/library/${name}.webp`), name).toBe(true);
});
