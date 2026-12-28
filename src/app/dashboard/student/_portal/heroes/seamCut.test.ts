// The cut at the seam is the seam itself as the camera sees it, whatever the depth of the thing cut.
import { describe, expect, it } from "vitest";
import { seamCut } from "./seamCut";

const WIDE: [number, number] = [0.987, 0.159];
const TALL: [number, number] = [0.26, -0.966];
const EYE = 11;
/** Where a point at a depth looks to be on the picture, from an eye on the axis. */
const seen = (x: number, y: number, depth: number, eye = EYE): [number, number] => [
  (x * eye) / (eye - depth),
  (y * eye) / (eye - depth),
];
const kept = (cut: ReturnType<typeof seamCut>, x: number, y: number, depth: number) =>
  cut.normal[0] * x + cut.normal[1] * y + cut.normal[2] * depth + cut.constant >= 0;

describe("seamCut", () => {
  it("keeps exactly what looks to be on its side of the line, at every depth", () => {
    let checked = 0;
    for (const seam of [WIDE, TALL])
      for (const slid of [0, 0.28, -0.28, 2.4, -5.6])
        for (const depth of [0, 0.1, 0.2, 0.9, -1.5, 3])
          for (let x = -6; x <= 6; x += 0.37)
            for (let y = -3; y <= 3; y += 0.41) {
              const [sx, sy] = seen(x, y, depth);
              const across = seam[0] * sx + seam[1] * sy - slid;
              // a hair from the line a rounding could fall either way
              if (Math.abs(across) < 1e-9) continue;
              expect(kept(seamCut(seam, slid, EYE, 1), x, y, depth)).toBe(across > 0);
              expect(kept(seamCut(seam, slid, EYE, -1), x, y, depth)).toBe(across < 0);
              checked++;
            }
    expect(checked).toBeGreaterThan(10_000);
  });

  it("the plane that stood straight up from the line cut a near thing past it: this one does not", () => {
    // the mouse on Reading and Writing leans the seam 0.28 toward Math; a glow 0.9 in front of the picture
    const slid = 0.28;
    const depth = 0.9;
    // a point that looks to be 0.01 past the line, on Math's side
    const looks = slid / WIDE[0] + 0.01;
    const x = (looks * (EYE - depth)) / EYE;
    expect(WIDE[0] * seen(x, 0, depth)[0]).toBeGreaterThan(slid);
    // straight up from the line it was kept as Reading and Writing's, over the seam
    expect(-WIDE[0] * x + slid).toBeGreaterThan(0);
    expect(kept(seamCut(WIDE, slid, EYE, -1), x, 0, depth)).toBe(false);
  });

  it("stands straight up from the line while the seam runs through the middle, and is of unit length", () => {
    expect(seamCut(WIDE, 0, EYE, 1).normal[2]).toBe(0);
    expect(seamCut(WIDE, 0, EYE, 1).constant).toBe(-0);
    for (const slid of [0, 0.28, -5.6]) {
      const { normal } = seamCut(TALL, slid, EYE, -1);
      expect(Math.hypot(...normal)).toBeCloseTo(1, 12);
    }
  });

  it("with no eye to speak of, falls back to the upright plane", () => {
    const cut = seamCut(WIDE, 0.5, 0, 1);
    expect(cut.normal[2]).toBe(0);
    expect(kept(cut, 1, 0, 0)).toBe(true);
    expect(kept(cut, 0, 0, 0)).toBe(false);
  });
});
