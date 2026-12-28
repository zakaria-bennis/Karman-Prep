import { describe, expect, it } from "vitest";
import { places, spring, type Sizes } from "./motion";

// a phone's sizes (skillShelves.module.css)
const Z: Sizes = { small: 34, pad: 16, rest: 8, out: 11.5, lift: 2 };
const HEAD = 70;
const spots = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ x: 70 + i * 120, y: 160, wide: 100 }));

describe("a skills folder's motion", () => {
  it("at rest stands upright, the front card in its place and the others looking out to its right", () => {
    const at = places(0, 0, HEAD, spots(4), Z);
    expect(at.map((p) => p.x)).toEqual([33, 41, 49, 57]);
    expect(new Set(at.map((p) => p.y))).toEqual(new Set([35]));
    expect(at.every((p) => p.scale === 0.34 && p.words === 0)).toBe(true);
  });

  it("slides the cards behind out sideways by the same step in every folder, clear of the name", () => {
    for (const n of [2, 3, 4]) {
      const at = places(0, 1, HEAD, spots(n), Z);
      expect(at[0].x).toBe(33);
      at.slice(1).forEach((p, i) => expect(p.x - at[i].x).toBe(11.5));
      expect(new Set(at.map((p) => p.y)).size).toBe(1);
      // the stack's own room, and the name begins 14 after it
      expect(at[n - 1].x + Z.small / 2).toBeLessThanOrEqual(Z.pad + Z.small + (n - 1) * 11.5);
    }
  });

  it("opens with each card large in its own place, and does not slide while open", () => {
    const at = places(1, 1, HEAD, spots(3), Z);
    expect(at.map((p) => [p.x, p.y])).toEqual(spots(3).map((s) => [s.x, s.y]));
    expect(at.every((p) => p.scale === 1 && p.words === 1)).toBe(true);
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
