import { describe, expect, it } from "vitest";
import { AT_PANE, PANE, resting, wayTo, type Page, type V3, type View } from "./way";

const home: View = { eye: [-4, 84, 448], look: [0, -0.04, -1], fov: 44, shift: [0, 0] };
const apart = (a: V3, b: V3) => Math.hypot(...a.map((v, i) => v - b[i]));
const SHAPES = [390 / 760, 768 / 1024, 1024 / 768, 1440 / 789, 2560 / 1080];
const each = (page: Page, run: (way: (t: number) => View, aspect: number) => void) => {
  for (const aspect of SHAPES) run(wayTo(page, home, aspect), aspect);
};

describe("the way to our cabin", () => {
  it("begins exactly where the home page stands and ends exactly where the eye rests", () => {
    for (const page of ["in", "up"] as const)
      each(page, (way, aspect) => {
        const end = resting(page, aspect);
        expect(apart(way(0).eye, home.eye)).toBeLessThan(0.01);
        expect(apart(way(0).look, home.look)).toBeLessThan(0.01);
        expect(way(0).fov).toBeCloseTo(home.fov, 3);
        expect(apart(way(1).eye, end.eye)).toBeLessThan(0.02);
        expect(apart(way(1).look, end.look)).toBeLessThan(0.01);
        expect(way(1).fov).toBeCloseTo(end.fov, 3);
        expect(way(1).shift[0]).toBeCloseTo(0, 5);
        expect(way(1).shift[1]).toBeCloseTo(end.shift[1], 5);
      });
  });

  it("has no jump: it slows all the way in, and the head never snaps round", () => {
    for (const page of ["in", "up"] as const)
      each(page, (way) => {
        let before = way(0);
        for (let i = 1; i <= 300; i++) {
          const now = way(i / 300);
          const left = apart(now.eye, way(1).eye);
          expect(apart(now.eye, before.eye)).toBeLessThan(0.35 + left * 0.07);
          expect(apart(now.look, before.look)).toBeLessThan(0.045);
          expect(Math.abs(now.shift[0] - before.shift[0])).toBeLessThan(0.02);
          before = now;
        }
      });
  });

  it("goes in through the middle of one pane, and touches no wall", () => {
    each("in", (way) => {
      expect(apart(way(AT_PANE).eye, PANE)).toBeLessThan(0.1);
      for (let i = 0; i <= 2000; i++) {
        const [x, y, z] = way(i / 2000).eye;
        /* the long wall, logs and window bars, is about half a metre thick */
        if (Math.abs(x - 3.25) < 0.25 && z < 0.3) {
          expect(Math.abs(y - PANE[1])).toBeLessThan(0.22);
          expect(Math.abs(z - PANE[2])).toBeLessThan(0.22);
        }
        if (x < 3 && z < 5) expect(z).toBeLessThan(-0.2);
      }
    });
  });

  it("clears the fence beside the lane", () => {
    each("in", (way) => {
      for (let i = 0; i <= 2000; i++) {
        const [x, y, z] = way(i / 2000).eye;
        if (z < 20 && x > 6.5) expect(y).toBeGreaterThan(1.6);
      }
    });
  });

  it("turns the tutor's welcome to the wall its words stand on, further on a narrower screen", () => {
    const turn = (aspect: number) => resting("desk", aspect).look[0];
    expect(turn(1280 / 800)).toBeGreaterThan(resting("in", 1280 / 800).look[0]);
    expect(turn(1024 / 768)).toBeGreaterThan(turn(1280 / 800));
    expect(turn(1280 / 800)).toBeGreaterThan(turn(2560 / 1080));
    expect(resting("desk", 390 / 844)).toEqual(resting("in", 390 / 844));
  });
});
