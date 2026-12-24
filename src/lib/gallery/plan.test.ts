import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  OUT,
  WORKS,
  before,
  indoors,
  settled,
  spoken,
  stand,
  standing,
  walked,
  type Room,
} from "./plan";
import WORDS from "./words.json";

const ROOM: Room = [0.12, 0.44];

describe("the walk through the research gallery", () => {
  it("lingers at every stop and is exactly there when the page is", () => {
    for (let k = 0; k <= WORKS.length; k++) {
      expect(walked(k)).toBeCloseTo(k, 6);
      if (k < WORKS.length) expect(walked(k + 0.15)).toBeCloseTo(k, 6);
      if (k > 0) expect(walked(k - 0.15)).toBeCloseTo(k, 6);
    }
  });

  it("finishes a step that stopped between two studies, the way it was going", () => {
    expect(settled(2.1, true)).toBeNull();
    expect(settled(2.9, false)).toBeNull();
    expect(settled(2.4, true)).toBe(3);
    expect(settled(2.6, false)).toBe(2);
    /* before the hall and on the way out, the page scrolls as any page */
    expect(settled(-0.5, true)).toBeNull();
    expect(settled(8.5, true)).toBeNull();
  });

  it("never walks backward and never jumps", () => {
    for (const aspect of [0.46, 1.6]) {
      let last = stand(0, aspect, ROOM);
      let p = 0;
      for (let s = 0.01; s <= OUT; s += 0.01) {
        const q = walked(s);
        expect(q).toBeGreaterThanOrEqual(p - 1e-9);
        p = q;
        const now = stand(p, aspect, ROOM);
        expect(Math.abs(now.x - last.x)).toBeLessThan(0.45);
        expect(Math.abs(now.yaw - last.yaw)).toBeLessThan(0.08);
        expect(Math.abs(now.tall - last.tall)).toBeLessThan(0.05);
        last = now;
      }
    }
  });

  it("puts a work inside the room its words leave on a phone", () => {
    WORKS.forEach((_, i) => {
      const pose = before(i + 1, 390 / 664, [0.14, 0.42]);
      const half = pose.tall * pose.z;
      /* where the picture's height puts a point on the wall, 0 at the top */
      const at = (y: number) => 0.5 - (y - pose.y - pose.lift * half) / (2 * half);
      expect(at(1.3)).toBeLessThan(0.42);
      expect(at(2.2)).toBeGreaterThan(0.14);
    });
  });

  it("says one study at a time, and rests the valley only while no opening is in view", () => {
    for (let p = 0; p <= WORKS.length; p += 0.05)
      expect([...Array(9).keys()].filter((k) => spoken(k, p) > 0.5).length).toBeLessThan(2);
    expect(indoors(0.5)).toBe(false);
    expect(indoors(4)).toBe(true);
    expect(standing(4)).toBe(1);
    expect(standing(OUT)).toBe(0);
  });

  it("has a mesh, its light, its lettering and a photograph for every work", () => {
    for (const key of WORKS) {
      expect((WORDS as Record<string, unknown[]>)[key].length).toBeGreaterThan(1);
      const files = [`${key}-flat.bin`];
      for (const hour of ["day", "dusk"])
        files.push(
          `${key}-flat-${hour}.webp`,
          `${key}-shade-${hour}.webp`,
          `still-${key}-${hour}.webp`
        );
      for (const f of files) expect(existsSync(`public/gallery/${f}`), f).toBe(true);
    }
  });
});
