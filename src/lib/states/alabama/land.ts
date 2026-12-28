/*
 * The ground at the Cahaba shoals: a wide, shallow river over ledges of rock, some of them standing out of the
 * water, and a wooded bank on each side. The river runs toward +z; the visitor wades up it, toward -z. Everything
 * that stands here asks this file how high the ground is, and the water asks it how deep it runs.
 */
import { BufferAttribute, BufferGeometry } from "three";
import { smooth } from "../numbers";
import { put } from "../pieces";

/** Half the river's width, and where it starts and ends. */
export const HALF = 13;
export const NEAR = 14;
export const FAR = -104;
/** Where the visitor stands when the page opens and when its last part comes in, and how far the rise goes. */
export const WALK = { from: 5.5, to: -46, end: -72 };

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

/** The middle of the river at z: it bends away to the left upstream. */
export const bend = (z: number) => 5.2 * Math.sin(z * 0.034 + 0.4) - 2;
/** The visitor's own way up the river: a little left of the middle, weaving. */
export const way = (z: number) => bend(z) - 1.6 + 1.3 * Math.sin(z * 0.11 + 0.6);

/** The bed is rock broken into plates, longer across the river than along it. For a place: how far it is from
 *  the crack at the plate's edge, and a number of the plate's own. */
export function plate(x: number, z: number): { edge: number; own: number } {
  const u = x * 0.31 + lumps(x * 0.23, z * 0.23) * 0.9;
  const v = z * 0.56 + lumps(x * 0.19 + 40, z * 0.27) * 0.7;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  let [near, next, own] = [9, 9, 0];
  for (let di = -1; di <= 1; di++)
    for (let dj = -1; dj <= 1; dj++) {
      const [a, b] = [i + di, j + dj];
      const d = Math.hypot(u - a - hash(a, b), v - b - hash(b + 17, a + 5));
      if (d < near) [next, near, own] = [near, d, hash(a + 31, b + 11)];
      else if (d < next) next = d;
    }
  return { edge: next - near, own };
}

/** How high the ground is. The water stands at 0. */
export function ground(x: number, z: number): number {
  const off = Math.abs(x - bend(z)) - HALF;
  const { edge, own } = plate(x, z);
  // the ledges come up in bars that cross the river; between them every plate lies under the water
  const bar = smooth(0.4, 0.62, lumps(x * 0.085 + 3, z * 0.2 + 1));
  const top = own < bar * 0.72 ? 0.05 + own * 0.24 : -0.13 - own * 0.2;
  // a plate's side is steep and its top nearly flat
  let y =
    -0.38 +
    (top + 0.38) * smooth(0.015, 0.19, edge) ** 0.45 +
    (lumps(x * 1.4, z * 1.4) - 0.5) * 0.035;
  // nothing stands in the visitor's way
  const aside = Math.abs(x - way(z));
  y = Math.min(y, -0.06 - 0.2 * smooth(1.6, 0.5, aside) + smooth(0.6, 2.4, aside) * 0.6);
  if (off > -3) {
    const bank =
      smooth(-3, 0.6, off) * 0.62 + smooth(0, 5, off) * 1.5 + Math.max(0, off - 3) * 0.16;
    y = Math.max(y, -0.38 + bank + (lumps(x * 0.6, z * 0.6) - 0.5) * 0.3 * smooth(-1, 2, off));
  }
  return y;
}

/** A cloth of points over (0..1, 0..1). `deep` gives each point three numbers of its own. */
export function cloth(
  across: number,
  up: number,
  at: (u: number, v: number) => [number, number, number],
  deep?: (x: number, z: number) => [number, number, number]
): BufferGeometry {
  const pos: number[] = [];
  const depth: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const p = at(i / across, j / up);
      pos.push(...p);
      if (deep) depth.push(...deep(p[0], p[2]));
    }
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  if (deep) put(g, "deep", depth, 3);
  g.setIndex(new BufferAttribute(Uint32Array.from(index), 1));
  g.computeVertexNormals();
  return g;
}
