/*
 * A Florida manatee, three meters long, nose toward +x. Shaped from photographs taken by the U.S. government in
 * Florida's springs: the back is one long arch, the head is small with no neck to speak of, the upper lip is two
 * heavy pads that hang over the mouth, the flippers bend at a wrist and carry three nails, and the tail is a
 * flat round paddle that beats up and down.
 */
import { SphereGeometry, type BufferGeometry } from "three";
import { loft, near, type Point, type Ring } from "../loft";

const BODY: readonly Ring[] = [
  [1.53, -0.215, 0.004, 0.004, 0.004],
  [1.528, -0.215, 0.115, 0.095, 0.1],
  [1.505, -0.21, 0.168, 0.138, 0.142],
  [1.45, -0.2, 0.19, 0.162, 0.158],
  [1.36, -0.18, 0.192, 0.178, 0.156],
  [1.25, -0.15, 0.2, 0.198, 0.165],
  [1.1, -0.11, 0.232, 0.232, 0.2],
  [0.93, -0.07, 0.29, 0.28, 0.25],
  [0.72, -0.03, 0.345, 0.325, 0.29],
  [0.48, -0.01, 0.43, 0.405, 0.35],
  [0.2, 0, 0.49, 0.46, 0.39],
  [-0.08, 0, 0.5, 0.465, 0.395],
  [-0.36, 0, 0.46, 0.43, 0.365],
  [-0.62, 0, 0.365, 0.345, 0.3],
  [-0.84, 0, 0.255, 0.235, 0.21],
  [-1.0, 0, 0.198, 0.145, 0.135],
  [-1.12, 0, 0.215, 0.092, 0.086],
  [-1.26, 0, 0.29, 0.062, 0.058],
  [-1.42, 0, 0.36, 0.046, 0.043],
  [-1.58, 0, 0.375, 0.034, 0.032],
  [-1.72, 0, 0.325, 0.024, 0.022],
  [-1.82, 0, 0.215, 0.015, 0.014],
  [-1.87, 0, 0.09, 0.008, 0.008],
  [-1.88, 0, 0.004, 0.002, 0.002],
];

/** Where the eye sits, on each side. */
export const EYE: Point = [1.2, -0.055, 0.186];

/** The face: worked with the thumbs. */
function face([x, y, z]: Point): Point {
  const side = Math.sign(z) || 1;
  const p: Point = [x, y, Math.abs(z)];
  // two heavy pads of upper lip, with a cleft between them, hanging over the mouth
  const pad = near(p, [1.47, -0.25, 0.105], [0.11, 0.1, 0.09]);
  const cleft = near(p, [1.53, -0.23, 0], [0.08, 0.13, 0.022]);
  // the mouth: a fold under the pads, running back and up; the lower jaw sits behind it
  const fold = near(p, [1.37, -0.316 + (1.37 - x) * 0.3, 0.12], [0.13, 0.016, 0.14]);
  const chin = near(p, [1.5, -0.37, 0], [0.1, 0.05, 0.2]);
  // a shallow bowl round the eye, and the brow over it
  const bowl = near(p, [EYE[0], EYE[1], 0.2], [0.05, 0.042, 0.07]);
  const brow = near(p, [1.18, 0.0, 0.17], [0.09, 0.04, 0.07]);
  // nostrils: two slits on top of the muzzle
  const nostril = near(p, [1.47, -0.07, 0.055], [0.024, 0.035, 0.02]);
  // the creases where the head meets the body
  const crease =
    near(p, [1.03, -0.14, 0.23], [0.016, 0.24, 0.22]) +
    near(p, [0.9, -0.18, 0.26], [0.018, 0.22, 0.22]);
  const out = pad * 0.042 - cleft * 0.034 - fold * 0.03 - crease * 0.014;
  const mid: Point = [Math.min(x, 1.42), -0.18, 0];
  const v: Point = [x - mid[0], y - mid[1], p[2]];
  const l = Math.hypot(...v) || 1;
  return [
    x + (v[0] / l) * out - chin * 0.085,
    y + (v[1] / l) * out - pad * 0.026 - nostril * 0.022 + brow * 0.008,
    side * Math.max(0, p[2] + (v[2] / l) * out - bowl * 0.014 + brow * 0.01),
  ];
}

export const body = (fine: boolean): BufferGeometry =>
  loft(BODY, { along: fine ? 260 : 150, around: fine ? 96 : 56, round: 2.12, shape: face });

/** A flipper: from the shoulder (its 0) out along +x, thick at the arm, flat at the hand. */
const ARM: readonly Ring[] = [
  [-0.02, 0, 0.17, 0.13, 0.1],
  [0.06, 0, 0.15, 0.11, 0.085],
  [0.14, 0, 0.115, 0.082, 0.066],
  [0.22, 0, 0.098, 0.062, 0.052],
  [0.31, 0, 0.098, 0.047, 0.041],
  [0.42, 0, 0.112, 0.036, 0.032],
  [0.52, 0, 0.114, 0.028, 0.026],
  [0.61, 0, 0.094, 0.021, 0.019],
  [0.67, 0, 0.056, 0.014, 0.013],
  [0.69, 0, 0.003, 0.002, 0.002],
];

export const flipper = (fine: boolean): BufferGeometry =>
  loft(ARM, {
    along: fine ? 70 : 40,
    around: fine ? 40 : 24,
    shape: ([x, y, z]) => {
      // skin gathered in rings at the elbow and the wrist
      const gather = Math.sin(x * 95) * 0.0035 * Math.exp(-(((x - 0.27) / 0.1) ** 2));
      const grow = 1 + gather / 0.05;
      // three nails along the front edge of the hand
      const nail = [0.06, 0.015, -0.03].reduce(
        (sum, at) =>
          sum + near([x, y, z], [0.65 - Math.abs(at) * 0.35, 0.012, at], [0.022, 0.03, 0.014]),
        0
      );
      return [x + nail * 0.012, y * grow + nail * 0.008, z * grow];
    },
  });

export const eye = (): BufferGeometry => new SphereGeometry(0.0165, 20, 14);
