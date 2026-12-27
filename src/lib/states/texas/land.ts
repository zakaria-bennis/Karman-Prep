/*
 * The ground at Enchanted Rock: one bare granite dome over the low oak country of the Texas Hill Country, a smaller
 * dome beyond it, and the way the visitor walks: from the bluebonnets at its foot, round its west side and up to
 * the pools on top. Everything that stands here asks this file how high the ground is.
 */
import { smooth } from "../numbers";

export type Dome = { x: number; z: number; r: number; h: number };
/** The rock itself. Texas Parks and Wildlife gives 425 feet above the park's floor; here it is 17. */
export const ROCK: Dome = { x: 10, z: -52, r: 40, h: 17 };
/** The smaller dome behind its west shoulder. */
export const LITTLE: Dome = { x: -52, z: -92, r: 27, h: 9.5 };

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Smooth lumps, 0 to 1. */
export function lumps(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j].map((v) => v * v * (3 - 2 * v));
  const row = (k: number) => hash(i, k) * (1 - f) + hash(i + 1, k) * f;
  return row(j) * (1 - g) + row(j + 1) * g;
}

/** How far out from a dome's middle, 0 at the top and 1 at its foot. Its outline is not a circle. */
export function out(d: Dome, x: number, z: number): number {
  const [dx, dz] = [x - d.x, z - d.z];
  const a = Math.atan2(dz, dx);
  const r = d.r * (1 + 0.09 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 3 + 2.2));
  return Math.hypot(dx, dz) / r;
}
/** A dome's height: a broad round top, flanks that can be walked, and a foot that meets the ground level. */
const rise = (d: Dome, x: number, z: number) => {
  const t = out(d, x, z);
  return t < 1 ? d.h * (1 - t ** 2.4) ** 1.3 : 0;
};

/** The pools on top: hollows in the granite that hold rain for a few weeks. x, z, and how wide. */
export const POOLS: readonly (readonly [number, number, number])[] = [
  [12.5, -55.5, 2.3],
  [17.5, -51, 1.5],
  [8, -50.5, 1.2],
  [15, -60, 1.0],
];
/** 1 in a pool, 0 well away from it. */
export function pool(x: number, z: number): number {
  let most = 0;
  for (const [px, pz, wide] of POOLS) {
    const edge = wide * (0.82 + 0.3 * lumps(x * 0.9 + px, z * 0.9 + pz));
    most = Math.max(most, smooth(edge + 0.5, edge - 0.25, Math.hypot(x - px, (z - pz) * 1.25)));
  }
  return most;
}

export function ground(x: number, z: number): number {
  const plain =
    (lumps(x * 0.045 + 3, z * 0.045) - 0.5) * 2.4 + (lumps(x * 0.14, z * 0.14 + 9) - 0.5) * 0.5;
  const rock = rise(ROCK, x, z) + rise(LITTLE, x, z);
  // the granite is smooth, with long low swells; the plain keeps its own small rises only where the rock is not
  const swell = (lumps(x * 0.11 + 20, z * 0.11) - 0.5) * 0.7 * smooth(0, 4, rock);
  return plain * smooth(7, 0, rock) + rock + swell - pool(x, z) * 0.16;
}

/** How much of the ground at a place is bare granite, 0 to 1. */
export const bare = (x: number, z: number) =>
  Math.max(smooth(1.02, 0.9, out(ROCK, x, z)), smooth(1.02, 0.9, out(LITTLE, x, z)));

/** The walk: where the visitor stands, and what they look at, at each sixth of the page; the last two are for the
 *  page's end, across the top. x, z, then the place looked at: x, how far above the eye, z. */
const WALK: readonly (readonly [number, number, number, number, number])[] = [
  [-4, 6, 3, 5.2, -52],
  [-10, -8, -3, 5.2, -52],
  [-17, -24, -25, 1.6, -52],
  [-17.5, -42, -36, -1.6, -68],
  [-8, -58, -11, -2.6, -86],
  [2, -62, 15, -2.6, -86],
  [9, -58, 31, -2.2, -50],
  [15, -54, 42, -0.4, -44],
  [21, -50, 50, 1.4, -38],
];
/** How many sixths of the walk the page's end adds. */
export const OVER = 2;
/** A smooth way through the walk's places: `u` runs from 0 to 6 while the page is read. */
export function walk(u: number): readonly number[] {
  const at = Math.min(WALK.length - 1.0001, Math.max(0, u));
  const i = Math.floor(at);
  const f = at - i;
  const w = (n: number) => WALK[Math.min(WALK.length - 1, Math.max(0, n))];
  const [a, b, c, d] = [w(i - 1), w(i), w(i + 1), w(i + 2)];
  return b.map(
    (v, k) =>
      v +
      0.5 *
        f *
        (c[k] -
          a[k] +
          f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k])))
  );
}
/** How high the visitor's eye is above the ground. */
export const EYE = 1.6;
