import { Vector3, Vector4 } from "three";
import { describe, expect, it } from "vitest";
import { FRAMED, emerge } from "./emerge";

const EYE = new Vector3(0, 1.55, 4.9);
/** Where a point is seen on the wall from the eye. */
const seen = (p: Vector3) => {
  const t = (EYE.z - 0.045) / (EYE.z - p.z);
  return [EYE.x + (p.x - EYE.x) * t, EYE.y + (p.y - EYE.y) * t];
};
const moved = (p: Vector3, out: number, framed = FRAMED) => {
  const v = new Vector4(p.x, p.y, p.z, 1).applyMatrix4(emerge(out, framed));
  return new Vector3(v.x, v.y, v.z).divideScalar(v.w);
};
const SPOTS = [
  new Vector3(-1.2, 0.4, 1.5),
  new Vector3(1.3, 2.8, 0.9),
  new Vector3(0, 1.2, 0.3),
  new Vector3(0.6, 2, -2),
];

describe("a picture that comes to life", () => {
  it("is flat in its frame, and ends as the sculpture itself", () => {
    for (const p of SPOTS) {
      expect(Math.abs(moved(p, 0).z - 0.045)).toBeLessThan(0.06);
      expect(moved(p, 1).distanceTo(p)).toBeLessThan(1e-9);
    }
  });

  it("shows the same picture flat as in depth, only smaller", () => {
    const whole = { size: 1, x: -0.006, y: 2.057 };
    for (const p of SPOTS)
      for (const out of [0, 0.3, 0.8])
        seen(moved(p, out, whole)).forEach((v, i) => expect(v).toBeCloseTo(seen(p)[i], 6));
  });

  it("keeps what is nearer in front, all the way", () => {
    for (const out of [0, 0.2, 0.6]) {
      const z = [-1, 0.2, 0.6, 1.4].map((d) => moved(new Vector3(0.2, 1.4, d), out).z);
      expect([...z].sort((a, b) => a - b)).toEqual(z);
    }
  });
});
