// @vitest-environment node
// The constellations' figures, and which star goes where when one becomes the next.
import { expect, it } from "vitest";
import { FIGURES } from "./constellationFigures";
import { places, STARS } from "./constellations";

it("draws only what the founder asked for, each whole and inside its place in the sky", () => {
  const names = FIGURES.map((f) => f.name);
  expect(names.slice(0, 3)).toEqual(["pi", "30-60-90 triangle", "sum sign"]);
  expect(names.join()).not.toMatch(/hexagon|axes|graph/);
  for (const f of FIGURES) {
    const used = new Set(f.lines.flat());
    expect([...used].sort((a, b) => a - b)).toEqual(f.stars.map((_, i) => i));
    expect(f.stars.length).toBeLessThan(STARS);
    for (const [x, y] of f.stars) expect(Math.hypot(x, y)).toBeLessThan(1.05);
  }
});

it("keeps both special right triangles true", () => {
  const corners = (name: string) => FIGURES.find((f) => f.name === name)!.stars;
  const [a, , top, , right] = corners("30-60-90 triangle");
  expect((top[1] - a[1]) / (right[0] - a[0])).toBeCloseTo(Math.sqrt(3), 1);
  const [b, , up, , over] = corners("45-45-90 triangle");
  expect(up[1] - b[1]).toBeCloseTo(over[0] - b[0], 5);
});

it("gives every place a star of its own, the nearest that is free", () => {
  const star = places(
    [
      [0, 0],
      [1, 0],
      [5, 5],
    ],
    [
      [0.9, 0],
      [0.1, 0],
    ]
  );
  expect(star).toEqual([1, 0]);
});
