/*
 * A brown pelican, Louisiana's bird, at rest on a piling: upright, its neck drawn back in an S and its long bill
 * laid down against its breast. Built from skins over joints (../pieces.ts), 0.83 high from its feet to its crown,
 * facing +x. `part` says what each point is (the shader colors by it), how far along that part it is, and where
 * round it; `follow` says how far it goes with the head when the bird looks round.
 */
import { BufferGeometry } from "three";
import { put, skin, type Joint } from "../pieces";

export const BODY = 0;
export const NECK = 1;
export const BILL = 2;
export const POUCH = 3;
export const WING = 4;
export const LEG = 5;
export const TAIL = 6;

const BODY_J: readonly Joint[] = [
  [-0.3, 0.17, 0, 0.03, 0.025],
  [-0.22, 0.21, 0, 0.095, 0.075],
  [-0.1, 0.27, 0, 0.15, 0.14],
  [0.02, 0.35, 0, 0.175, 0.17],
  [0.1, 0.44, 0, 0.165, 0.165],
  [0.15, 0.52, 0, 0.125, 0.13],
  [0.16, 0.585, 0, 0.08, 0.09],
];
/** Up from the shoulders, back, and forward again to the head: the neck is folded while the bird rests. */
const NECK_J: readonly Joint[] = [
  [0.14, 0.55, 0, 0.082, 0.088],
  [0.1, 0.62, 0, 0.062, 0.066],
  [0.055, 0.68, 0, 0.05, 0.053],
  [0.038, 0.745, 0, 0.045, 0.047],
  [0.062, 0.802, 0, 0.046, 0.05],
  [0.115, 0.828, 0, 0.049, 0.05],
  [0.162, 0.816, 0, 0.041, 0.043],
  [0.192, 0.795, 0, 0.03, 0.033],
];
/** The upper bill: long, flat, and hooked at its tip. It lies down the breast. */
const BILL_J: readonly Joint[] = [
  [0.176, 0.806, 0, 0.028, 0.02],
  [0.208, 0.752, 0, 0.026, 0.016],
  [0.246, 0.665, 0, 0.024, 0.013],
  [0.282, 0.575, 0, 0.021, 0.011],
  [0.308, 0.498, 0, 0.017, 0.01],
  [0.322, 0.452, 0, 0.012, 0.011],
  [0.318, 0.428, 0, 0.004, 0.006],
];
/** The pouch under it, slack while the bird rests. */
const POUCH_J: readonly Joint[] = [
  [0.166, 0.786, 0, 0.012, 0.016],
  [0.182, 0.722, 0, 0.02, 0.034],
  [0.214, 0.64, 0, 0.022, 0.04],
  [0.25, 0.56, 0, 0.018, 0.03],
  [0.284, 0.492, 0, 0.011, 0.016],
  [0.306, 0.448, 0, 0.004, 0.006],
];
const wing = (z: number): readonly Joint[] => [
  [0.13, 0.5, z * 0.9, 0.025, 0.06],
  [0.08, 0.42, z, 0.035, 0.12],
  [0.0, 0.33, z * 1.02, 0.036, 0.135],
  [-0.1, 0.25, z * 0.96, 0.03, 0.11],
  [-0.2, 0.185, z * 0.8, 0.022, 0.07],
  [-0.29, 0.14, z * 0.55, 0.012, 0.035],
  [-0.34, 0.115, z * 0.4, 0.004, 0.01],
];
const TAIL_J: readonly Joint[] = [
  [-0.2, 0.2, 0, 0.08, 0.03],
  [-0.29, 0.155, 0, 0.085, 0.016],
  [-0.345, 0.125, 0, 0.065, 0.008],
];
/** Short legs, and big webbed feet flat on the wood. */
const leg = (z: number): readonly Joint[] => [
  [0.03, 0.2, z, 0.036, 0.04],
  [0.035, 0.12, z, 0.022, 0.024],
  [0.04, 0.05, z, 0.016, 0.017],
  [0.05, 0.012, z, 0.018, 0.012],
  [0.11, 0.008, z * 1.3, 0.045, 0.007],
  [0.15, 0.006, z * 1.35, 0.025, 0.004],
];

export function pelican(fine: boolean): BufferGeometry {
  const n = fine ? 1 : 0.6;
  const parts: [readonly Joint[], number, number, number, (t: number) => number][] = [
    [BODY_J, BODY, 26, 22, () => 0],
    [NECK_J, NECK, 44, 18, (t) => t ** 1.6],
    [BILL_J, BILL, 22, 12, () => 1],
    [POUCH_J, POUCH, 18, 10, () => 1],
    [wing(0.15), WING, 26, 14, () => 0],
    [wing(-0.15), WING, 26, 14, () => 0],
    [TAIL_J, TAIL, 8, 10, () => 0],
    [leg(0.065), LEG, 14, 8, () => 0],
    [leg(-0.065), LEG, 14, 8, () => 0],
  ];
  const pos: number[] = [];
  const nor: number[] = [];
  const part: number[] = [];
  const follow: number[] = [];
  const index: number[] = [];
  for (const [joints, kind, steps, round, goes] of parts) {
    const along = Math.max(6, Math.round(steps * n));
    const around = Math.max(8, Math.round(round * (fine ? 1 : 0.75)));
    const g = skin(joints, along, around);
    const base = pos.length / 3;
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= around; i++) {
        part.push(kind, j / along, i / around);
        follow.push(goes(j / along));
      }
    index.push(...Array.from(g.index!.array, (v) => v + base));
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "part", part, 3);
  put(g, "follow", follow, 1);
  g.setIndex(index);
  return g;
}

/** A pelican on the wing, seen far off: a body and two long wings, 1 from tip to middle, its head toward -x. */
export function glider(): BufferGeometry {
  const pos: number[] = [];
  const tri = (...p: number[]) => pos.push(...p);
  for (const side of [-1, 1]) {
    tri(-0.12, 0, 0, 0.2, 0, 0, 0.02, 0, side * 0.55);
    tri(0.2, 0, 0, 0.16, 0, side * 0.6, 0.02, 0, side * 0.55);
    tri(0.02, 0, side * 0.55, 0.16, 0, side * 0.6, 0.1, 0, side);
  }
  tri(-0.5, 0.02, 0, 0.3, 0.07, 0, 0.3, -0.05, 0);
  tri(-0.5, 0.02, 0, 0.3, 0, 0.06, 0.3, 0, -0.06);
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  return g;
}
