// The shape of the valley as numbers: how high each place is, and the way through it. Plain arithmetic, so it
// is tested without a graphics card (land.test.ts). x is across, y is along, z is up.
import { LAND } from "./shader";

/** The heights file: this many places across and along; a height is LOW + STEP * n (valley-bake.py). */
export const GRID = { w: 512, h: 1024 } as const;
const LOW = -1.5;
const STEP = 0.0025;

export type Heights = Float32Array;

/** Unpacks the heights: each was kept as its step from the three places before it, low bytes first. */
export function gridHeights(bytes: Uint8Array): Heights {
  const { w, h } = GRID;
  const count = w * h;
  if (bytes.length !== count * 2) throw new Error("valley: the heights file is the wrong size");
  const n = new Int32Array(count);
  const out = new Float32Array(count);
  for (let j = 0, i = 0; j < h; j++)
    for (let c = 0; c < w; c++, i++) {
      const step = ((bytes[i] | (bytes[count + i] << 8)) << 16) >> 16;
      const left = c ? n[i - 1] : 0;
      const above = j ? n[i - w] : 0;
      n[i] = step + left + above - (c && j ? n[i - w - 1] : 0);
      out[i] = LOW + STEP * n[i];
    }
  return out;
}

export function heightAt(heights: Heights, x: number, y: number): number {
  const { w, h } = GRID;
  // a kept place is the middle of its square, as a picture's dot is
  const u = Math.min(w - 1, Math.max(0, ((x - LAND.x0) / (LAND.x1 - LAND.x0)) * w - 0.5));
  const v = Math.min(h - 1, Math.max(0, ((y - LAND.y0) / (LAND.y1 - LAND.y0)) * h - 0.5));
  const i = Math.min(w - 2, Math.floor(u));
  const j = Math.min(h - 2, Math.floor(v));
  const f = u - i;
  const at = (k: number) => heights[k] * (1 - f) + heights[k + 1] * f;
  return at(j * w + i) * (1 - (v - j)) + at((j + 1) * w + i) * (v - j);
}

/** The middle of the valley floor at `y`: it winds. */
export const middle = (y: number) => 0.9 * Math.sin(y * 0.16 + 0.4);

/** Where the camera is at `p` (0 to 1 along the way), what it looks at, and how far it banks into the turn.
 *  It breathes a little with `time` and leans with the pointer. */
export function look(heights: Heights, p: number, time: number, lean: [number, number]) {
  const into = Math.min(1, p * 5);
  const arc = Math.sin(p * Math.PI);
  const way = (y: number) => middle(y) * into;
  const y = -0.2 + 26 * p;
  const x = way(y);
  const under = Math.max(...[0, 0.7, 1.5].map((on) => heightAt(heights, x, y + on)));
  const z =
    1.12 + Math.max(0, under + 0.55 - 1.12) * 0.6 + 0.55 * arc + 0.018 * Math.sin(time * 0.42);
  return {
    eye: [x + 0.012 * Math.sin(time * 0.31) + lean[0] * 0.05, y, z - lean[1] * 0.03] as const,
    at: [way(y + 5) * 0.8 + lean[0] * 0.22, y + 5, z - 0.22 - 0.5 * arc - lean[1] * 0.1] as const,
    roll: -0.05 * Math.cos(y * 0.16 + 0.4) * into * arc + 0.002 * Math.sin(time * 0.27),
  };
}
