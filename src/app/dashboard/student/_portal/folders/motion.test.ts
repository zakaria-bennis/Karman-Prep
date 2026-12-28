import { describe, expect, it } from "vitest";
import { places, spring, type Sizes } from "./motion";

// the computer's sizes (skillFolders.module.css)
const Z: Sizes = { card: 53, small: 41, pad: 20, rest: 9, out: 16, lift: 2, shift: 130 };
const HEAD = 94;
const rows = (n: number) => Array.from({ length: n }, (_, i) => HEAD + 35 + i * 70);

describe("a skills folder's motion", () => {
  it("at rest stands upright, the front card in its place and the others looking out to its right", () => {
    const at = places(0, 0, HEAD, rows(4), Z);
    expect(at.map((p) => p.x)).toEqual([46.5, 55.5, 64.5, 73.5]);
    expect(new Set(at.map((p) => p.y))).toEqual(new Set([47]));
    expect(at.every((p) => p.scale === 1 && p.row === 0)).toBe(true);
  });

  it("slides the cards behind out sideways by the same step in every folder, clear of the name", () => {
    for (const n of [2, 3, 4]) {
      const at = places(0, 1, HEAD, rows(n), Z);
      expect(at[0].x).toBe(46.5);
      at.slice(1).forEach((p, i) => expect(p.x - at[i].x).toBe(16));
      expect(new Set(at.map((p) => p.y)).size).toBe(1);
      // the stack's own room ends at 132, the name begins at 150
      expect(at[n - 1].x + Z.card / 2).toBeLessThan(132);
    }
  });

  it("opens with each card in its own row, and does not slide while open", () => {
    const at = places(1, 1, HEAD, rows(3), Z);
    expect(at.map((p) => p.y)).toEqual(rows(3));
    expect(at.every((p) => p.x === 40.5 && p.row === 1)).toBe(true);
    expect(at[0].scale).toBeCloseTo(41 / 53);
  });

  it("settles without going past, and turns round from where it is", () => {
    const s = spring(0);
    s.set(1, 0.62);
    let most = 0;
    let ms = 0;
    while (s.step(16) && ms < 3000) {
      most = Math.max(most, s.x);
      ms += 16;
    }
    expect(s.x).toBe(1);
    expect(most).toBeLessThanOrEqual(1);
    expect(ms).toBeLessThan(1500);
    s.set(0, 0.5);
    for (let i = 0; i < 6; i++) s.step(16);
    const half = s.x;
    s.set(1, 0.62);
    s.step(2);
    expect(Math.abs(s.x - half)).toBeLessThan(0.03);
  });
});
