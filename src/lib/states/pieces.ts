/*
 * Tools for building what stands in a state's scene, point by point: flat pieces for leaves, a skin drawn along
 * joints for an animal, and many copies of one leafy thing. (loft.ts does the same for a body made of rings.)
 */
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
} from "three";

export type V = [number, number, number];
export const put = (g: BufferGeometry, name: string, data: ArrayLike<number>, size: number) =>
  g.setAttribute(name, new BufferAttribute(Float32Array.from(data), size));

/** Collects flat pieces: each triangle has one face, and says how green it is and how light. */
export class Pieces {
  private pos: number[] = [];
  private nor: number[] = [];
  private tint: number[] = [];
  private from: number[] = [];
  /** Where the next pieces grow from, for a plant that opens and drops them (georgia/shapes.ts). */
  heart: V | null = null;
  /** `round`: the way each corner faces, for a piece of something smooth. `spot`: one number a corner, for a piece
   *  whose picture the shader draws. */
  tri(
    a: V,
    b: V,
    c: V,
    green: number,
    light: number,
    round?: readonly [V, V, V],
    spot = [0, 0, 0]
  ) {
    const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    // most leaves face the light more than their own angle says
    const m = [n[0] / l, Math.abs(n[1] / l) + 0.5, n[2] / l];
    const k = Math.hypot(...m);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      this.nor.push(...(round ? round[i] : [m[0] / k, m[1] / k, m[2] / k]));
      this.tint.push(green, light, spot[i]);
      if (this.heart) this.from.push(...this.heart);
    }
  }
  done(): BufferGeometry {
    const g = new BufferGeometry();
    put(g, "position", this.pos, 3);
    put(g, "normal", this.nor, 3);
    put(g, "tint", this.tint, 3);
    if (this.from.length) put(g, "heart", this.from, 3);
    return g;
  }
}

export type Spot = { at: V; size: number; turn: number; seed: number; sway: number };
/** Many of one leafy thing. */
export function many(one: BufferGeometry, spots: readonly Spot[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.index = one.index;
  for (const name of ["position", "normal", "tint", "heart"])
    if (one.hasAttribute(name)) g.setAttribute(name, one.getAttribute(name));
  const at = new Float32Array(spots.flatMap((s) => [...s.at, s.size]));
  const own = new Float32Array(spots.flatMap((s) => [s.turn, s.seed, s.sway]));
  g.setAttribute("at", new InstancedBufferAttribute(at, 4));
  g.setAttribute("own", new InstancedBufferAttribute(own, 3));
  g.instanceCount = spots.length;
  return g;
}

/** A place on an animal: along, up, across, then half its width and half its height there. */
export type Joint = [x: number, y: number, z: number, wide: number, high: number];
/** A smooth way through the joints. */
function way(joints: readonly Joint[], t: number): Joint {
  const at = Math.min(joints.length - 1.0001, t * (joints.length - 1));
  const i = Math.floor(at);
  const f = at - i;
  const j = (n: number) => joints[Math.min(joints.length - 1, Math.max(0, n))];
  const [a, b, c, d] = [j(i - 1), j(i), j(i + 1), j(i + 2)];
  return b.map(
    (v, k) =>
      v +
      0.5 *
        f *
        (c[k] -
          a[k] +
          f * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + f * (3 * (v - c[k]) + d[k] - a[k])))
  ) as Joint;
}
/** Skin round the joints. */
export function skin(joints: readonly Joint[], along: number, around: number) {
  const pos: number[] = [];
  for (let j = 0; j <= along; j++) {
    const t = j / along;
    const [x, y, z, wide, high] = way(joints, t);
    const [a, b] = [way(joints, Math.max(0, t - 0.01)), way(joints, Math.min(1, t + 0.01))];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    for (let i = 0; i <= around; i++) {
      const s = (i / around) * Math.PI * 2;
      const up = Math.cos(s) * Math.max(0, high);
      pos.push(x + nx * up, y + ny * up, z + Math.sin(s) * Math.max(0, wide));
    }
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  const index: number[] = [];
  for (let j = 0; j < along; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i;
      index.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
    }
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
