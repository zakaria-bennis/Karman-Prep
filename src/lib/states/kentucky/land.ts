/*
 * The ground of a horse pasture in Kentucky's Inner Bluegrass, the country round the Kentucky Horse Park north of
 * Lexington: low rolling grass, a long white plank fence, a mare and her foal on its far side, one big tulip
 * poplar (the state tree), and a barn on the next rise. Everything that stands here asks this file how high the
 * ground is, and where things are.
 */
import { dice, smooth } from "../numbers";
import type { Spot } from "../pieces";

/** The walk while the page is read, and how much farther it goes, through the gate, over the page's last part. */
export const WALK = { from: 2.5, to: -35.5, end: -46 };
/** How high the visitor's eye is above the grass. */
export const EYE = 1.6;
/** Where the cross fence and its gate stand. */
export const GATE = -41;
/** How far the walker keeps from the fence. */
export const BESIDE = 2.1;

/** The long fence: how far to one side it is at each step. The ground shader draws its shadow from the same line. */
export const fence = (z: number) => Math.sin(z * 0.06 + 0.3) * 1.5 + BESIDE;
/** The walker's own line. */
export const path = (z: number) => fence(z) - BESIDE;

export function ground(x: number, z: number): number {
  const roll =
    Math.sin(x * 0.045 + 0.6) * Math.cos(z * 0.05) * 0.9 +
    Math.sin(z * 0.09 + x * 0.03 + 1) * 0.5 +
    Math.sin(x * 0.21 + z * 0.13) * 0.1;
  // the barn's rise, off to the right and ahead
  const rise = 3.4 * smooth(-48, -92, z) * smooth(4, 34, x);
  // and the land falls a little to the left, so the far fields show
  const fall = -2.2 * smooth(-6, -60, x);
  return roll + rise + fall;
}

/** The posts of the long fence, eight feet apart, from behind the walker to well past the gate. */
export function posts(): [x: number, z: number][] {
  const out: [number, number][] = [];
  for (let z = 6.2; z > -78; z -= 2.44) out.push([fence(z), z]);
  return out;
}
/** The post the cardinal sits on, the second one ahead as the page opens, and his mate's, well along the walk. */
export const PERCH = posts()[3];
export const PERCH_2 = posts()[13];

/** The mare and her foal, on the far side of the fence. */
export const MARE: readonly [x: number, z: number, turn: number] = [fence(-17) + 5.4, -17.5, 3.45];
export const FOAL: readonly [x: number, z: number, turn: number] = [fence(-15) + 7.6, -15.4, 2.95];
/** The others, far off in the same field. */
export const HERD: readonly (readonly [x: number, z: number, turn: number, coat: number])[] = [
  [fence(-40) + 7.5, -40.5, 2.2, 2],
  [fence(-43) + 10.5, -44, 3.6, 0],
  [31, -52, 2.2, 3],
  [9.5, -60, 5.2, 1],
  [25, -30, 0.7, 0],
];
/** The tulip poplar: beside the barn's rise, far enough off that the page's first words and its menu have the
 *  open sky behind them. The walk comes nearer to it all the way. */
export const POPLAR: readonly [x: number, z: number] = [60, -70];
/** Other trees, far enough off to be drawn simply: where, how big, which way turned. */
export const TREES: readonly (readonly [x: number, z: number, size: number, turn: number])[] = [
  [-26, -44, 0.8, 1.2],
  [-44, -74, 1.0, 4.0],
  [-34, -98, 0.9, 2.2],
  [84, -52, 0.8, 5.1],
  [22, -112, 0.9, 0.4],
  [96, -84, 0.9, 3.0],
  [30, -108, 1.0, 2.9],
  [-60, -40, 0.9, 5.6],
  [-74, -100, 1.1, 0.9],
  [78, -110, 1.0, 1.7],
];
/** The barn, on its rise. */
export const BARN: readonly [x: number, z: number, turn: number] = [36, -90, -0.5];

const spot = (x: number, z: number, size: number, next: () => number, sink = 0.02): Spot => ({
  at: [x, ground(x, z) - sink, z],
  size,
  turn: next() * 6.28,
  seed: next(),
  sway: 1,
});

/** The long grass nobody mows under the fence, and the shorter tufts of the pasture near the walk. */
export function tufts(small: boolean): Spot[] {
  const next = dice(41);
  const out: Spot[] = [];
  const under = small ? 420 : 1000;
  for (let i = 0; i < under; i++) {
    const z = 6 - next() * 82;
    const x = fence(z) + (next() - 0.5) * 0.7;
    out.push(spot(x, z, 0.5 + next() * 0.45, next));
  }
  const field = small ? 1100 : 3400;
  for (let i = 0; i < field; i++) {
    const z = 5 - next() * 60;
    const off = (next() < 0.5 ? -1 : 1) * next() ** 1.4 * 14;
    const x = path(z) + off;
    // none where the fence's own grass already stands, and none in the gateway
    if (Math.abs(x - fence(z)) < 0.5 || (Math.abs(z - GATE) < 1.2 && Math.abs(x - path(z)) < 1.6))
      continue;
    out.push(spot(x, z, 0.16 + next() * 0.2, next));
  }
  // the nearest first, so the graphics card can skip what they hide
  return out.sort((a, b) => b.at[2] - a.at[2]);
}

/** Goldenrod, the state flower, along the far side of the fence: thick in some stretches, none in others. */
export function goldenrod(small: boolean): Spot[] {
  const next = dice(1926);
  const out: Spot[] = [];
  const want = small ? 34 : 64;
  for (let tries = 0; out.length < want && tries < 4000; tries++) {
    const z = 4 - next() * 62;
    if (Math.sin(z * 0.37 + 1.1) + Math.sin(z * 0.11) * 0.6 < -0.25) continue;
    const x = fence(z) + 0.35 + next() ** 2 * 1.5;
    if (out.some((s) => Math.hypot(s.at[0] - x, s.at[2] - z) < 0.42)) continue;
    out.push(spot(x, z, 0.85 + next() * 0.5, next, 0.03));
  }
  return out.sort((a, b) => b.at[2] - a.at[2]);
}

/** The ground the shade picture covers: from `x`, `z`, so far each way. */
export const SHADE = { x: -16, z: -82, wide: 90, long: 86, cols: 180, rows: 172 } as const;
/** The way the afternoon sun throws a shadow along the ground, for each unit of height (shaders.ts has the same
 *  sun). */
export const THROW: readonly [number, number] = [-0.887, 0.903];
/** Where the poplar's shade lies, 0 to 255, for the ground and the grass to read: a crown's worth of leaves, with
 *  the light coming through between them. `crown` gives each cluster of leaves: where it is and how big. */
export function shade(crown: readonly (readonly [number, number, number, number])[]): Uint8Array {
  const { cols, rows } = SHADE;
  const dark = new Float32Array(cols * rows);
  const [cw, ch] = [SHADE.wide / cols, SHADE.long / rows];
  const blot = (cx: number, cz: number, r: number, most: number) => {
    const [i0, i1] = [Math.floor((cx - r - SHADE.x) / cw), Math.ceil((cx + r - SHADE.x) / cw)];
    const [j0, j1] = [Math.floor((cz - r - SHADE.z) / ch), Math.ceil((cz + r - SHADE.z) / ch)];
    for (let j = Math.max(0, j0); j < Math.min(rows, j1); j++)
      for (let i = Math.max(0, i0); i < Math.min(cols, i1); i++) {
        const d = Math.hypot(SHADE.x + (i + 0.5) * cw - cx, SHADE.z + (j + 0.5) * ch - cz) / r;
        if (d < 1) {
          const v = smooth(1, 0.3, d) * most;
          dark[j * cols + i] = 1 - (1 - dark[j * cols + i]) * (1 - v);
        }
      }
  };
  for (const [x, y, z, r] of crown) blot(x + THROW[0] * y, z + THROW[1] * y, r * 1.15, 0.5);
  // the animals stand on their own shadows
  for (const [x, z] of [MARE, FOAL, ...HERD]) blot(x - 0.5, z + 0.5, 1.25, 0.6);
  return Uint8Array.from(dark, (v) => Math.round(Math.min(1, v) * 255));
}
