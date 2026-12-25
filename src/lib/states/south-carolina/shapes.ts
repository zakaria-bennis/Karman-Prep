/*
 * What stands in South Carolina's flooded forest: the trees with their knees, boughs of cypress needles, the fans
 * of the dwarf palmetto, and a great egret. All of them are built here, point by point; how they are lit and
 * colored is in shaders.ts.
 */
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  SphereGeometry,
} from "three";
import { dice } from "../numbers";

type V = [number, number, number];
const put = (g: BufferGeometry, name: string, data: ArrayLike<number>, size: number) =>
  g.setAttribute(name, new BufferAttribute(Float32Array.from(data), size));

/** A post of points, round and high: the vertex shader makes a tree of it, or a knee. */
export function trunks(
  list: readonly { x: number; z: number; r: number; h: number; seed: number; knee?: boolean }[],
  [around, high]: readonly [around: number, high: number]
): InstancedBufferGeometry {
  const pos: number[] = [];
  const index: number[] = [];
  // closer together near the water, where the foot spreads
  for (let j = 0; j <= high; j++)
    for (let i = 0; i <= around; i++) pos.push(i / around, (j / high) ** 2.3, 0);
  for (let j = 0; j < high; j++)
    for (let i = 0; i < around; i++) {
      const a = j * (around + 1) + i;
      index.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
    }
  const g = new InstancedBufferGeometry();
  put(g, "position", pos, 3);
  g.setIndex(index);
  const at = new Float32Array(list.flatMap((t) => [t.x, t.z, t.r, t.h]));
  const own = new Float32Array(list.flatMap((t) => [t.seed, t.knee ? 1 : 0]));
  g.setAttribute("at", new InstancedBufferAttribute(at, 4));
  g.setAttribute("own", new InstancedBufferAttribute(own, 2));
  g.instanceCount = list.length;
  return g;
}

/** Collects flat pieces: each triangle has one face, and says how green it is and how light. */
class Pieces {
  private pos: number[] = [];
  private nor: number[] = [];
  private tint: number[] = [];
  tri(a: V, b: V, c: V, green: number, light: number) {
    const [u, v] = [b, c].map((p) => p.map((n, i) => n - a[i]));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    // most leaves face the light more than their own angle says
    const m = [n[0] / l, Math.abs(n[1] / l) + 0.5, n[2] / l];
    const k = Math.hypot(...m);
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) {
      this.nor.push(m[0] / k, m[1] / k, m[2] / k);
      this.tint.push(green, light, 0);
    }
  }
  done(): BufferGeometry {
    const g = new BufferGeometry();
    put(g, "position", this.pos, 3);
    put(g, "normal", this.nor, 3);
    put(g, "tint", this.tint, 3);
    return g;
  }
}

/** One bough: a branch that reaches out and hangs, with feathers of needles on both sides of it. */
export function bough(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(23);
  const along = (t: number): V => [
    t * 2.6,
    0.5 * Math.sin(t * 2.1) - t * t * 0.95,
    Math.sin(t * 3) * 0.16,
  ];
  for (let i = 0; i < 9; i++) {
    const [a, b] = [along(i / 9), along((i + 1) / 9)];
    const w = 0.045 * (1 - i / 10);
    const up: V = [a[0], a[1] + w, a[2]];
    made.tri(a, b, up, 0, 0.4);
    made.tri([a[0], a[1], a[2] - w], b, [a[0], a[1], a[2] + w], 0, 0.4);
  }
  const sprays = fine ? 40 : 26;
  for (let i = 0; i < sprays; i++) {
    const t = 0.18 + (i / sprays) * 0.82;
    const from = along(t);
    const side = i % 2 ? 1 : -1;
    const turn = side * (0.75 + next() * 0.6);
    const long = (0.62 + next() * 0.45) * (1.15 - t * 0.5);
    const drop = 0.35 + next() * 0.55;
    const light = next();
    const leaves = fine ? 13 : 9;
    const spot = (s: number): V => [
      from[0] + Math.cos(turn) * long * s,
      from[1] - drop * long * s * (0.4 + s * 0.7),
      from[2] + Math.sin(turn) * long * s,
    ];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [spot(k / 4), spot((k + 1) / 4)];
      const w = 0.008 * (1 - k / 5);
      made.tri([a[0], a[1] + w, a[2]], b, [a[0], a[1] - w, a[2]], 0.75, light * 0.5);
      made.tri([a[0] - w, a[1], a[2] - w], b, [a[0] + w, a[1], a[2] + w], 0.75, light * 0.5);
    }
    for (let k = 0; k < leaves; k++) {
      const s = (k + 0.6) / leaves;
      const at = spot(s);
      const reach = 0.135 * Math.sin(Math.min(1, s * 1.25 + 0.18) * Math.PI) + 0.035;
      for (const hand of [-1, 1]) {
        const lean = turn + hand * 1.05;
        const tip: V = [
          at[0] + Math.cos(lean) * reach,
          at[1] - reach * 0.45,
          at[2] + Math.sin(lean) * reach,
        ];
        const wide = 0.021;
        made.tri(
          [at[0] - Math.cos(turn) * wide, at[1], at[2] - Math.sin(turn) * wide],
          tip,
          [at[0] + Math.cos(turn) * wide, at[1], at[2] + Math.sin(turn) * wide],
          1,
          light * 0.7 + s * 0.3
        );
      }
    }
  }
  return made.done();
}

/** One leaf of the dwarf palmetto: a stem, and a fan of folded fingers that droop at their tips. */
export function fan(): BufferGeometry {
  const made = new Pieces();
  const top: V = [0.34, 0.86, 0];
  made.tri([0, 0, -0.012], [0, 0, 0.012], top, 0.7, 0.35);
  const fingers = 21;
  for (let i = 0; i < fingers; i++) {
    const a = ((i / (fingers - 1)) * 2 - 1) * 2.15;
    const long = 0.62 * (1 - Math.abs(a) * 0.12);
    // the fan stands tipped back, facing the sky and the path
    const way = (r: number, off: number, sink: number): V => {
      const [c, s] = [Math.cos(a + off), Math.sin(a + off)];
      return [top[0] + c * r * 0.72, top[1] + c * r * 0.62 - sink, top[2] + s * r];
    };
    const fold = way(long * 0.62, 0, -0.018);
    const [left, right] = [way(long * 0.6, -0.088, 0.02), way(long * 0.6, 0.088, 0.02)];
    const tip = way(long, 0, 0.1 + Math.abs(a) * 0.03);
    const light = 0.35 + 0.5 * ((i * 7) % 5) * 0.2;
    made.tri(top, left, fold, 1, light);
    made.tri(top, fold, right, 1, light + 0.25);
    made.tri(left, tip, fold, 1, light);
    made.tri(fold, tip, right, 1, light + 0.25);
  }
  return made.done();
}

/** A low mound of moss and roots, just out of the water. */
export function mound(): BufferGeometry {
  const g = new SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const lump =
      1 +
      Math.sin(x * 4 + z * 3) * 0.15 +
      Math.sin(z * 7 - x * 5) * 0.08 +
      Math.sin(x * 13 + z * 11) * 0.03;
    // steep at its edge, as roots hold it, and uneven on top
    const top = 0.3 + Math.sin(x * 5 - z * 4) * 0.07 + Math.sin(z * 9 + x * 6) * 0.03;
    p.setXYZ(i, x * lump, y ** 0.7 * top, z * lump);
  }
  g.computeVertexNormals();
  put(g, "tint", Array.from({ length: p.count }, () => [0.72, 0.1, 0]).flat(), 3);
  return g;
}

export type Spot = { at: V; size: number; turn: number; seed: number; sway: number };
/** Many of one leafy thing. */
export function many(one: BufferGeometry, spots: readonly Spot[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.index = one.index;
  for (const name of ["position", "normal", "tint"]) g.setAttribute(name, one.getAttribute(name));
  const at = new Float32Array(spots.flatMap((s) => [...s.at, s.size]));
  const own = new Float32Array(spots.flatMap((s) => [s.turn, s.seed, s.sway]));
  g.setAttribute("at", new InstancedBufferAttribute(at, 4));
  g.setAttribute("own", new InstancedBufferAttribute(own, 3));
  g.instanceCount = spots.length;
  return g;
}

/** A place on the egret: along, up, across, then half its width and half its height there. */
type Joint = [x: number, y: number, z: number, wide: number, high: number];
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
function skin(joints: readonly Joint[], along: number, around: number) {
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

const BODY: readonly Joint[] = [
  [-0.36, 0.47, 0, 0.012, 0.006],
  [-0.31, 0.5, 0, 0.036, 0.02],
  [-0.22, 0.55, 0, 0.062, 0.052],
  [-0.1, 0.61, 0, 0.086, 0.09],
  [0.02, 0.66, 0, 0.092, 0.106],
  [0.11, 0.7, 0, 0.076, 0.09],
  [0.17, 0.735, 0, 0.05, 0.06],
  [0.2, 0.755, 0, 0.03, 0.036],
];
/** The long plumes that hang over its tail. */
const PLUME: readonly Joint[] = [
  [-0.02, 0.73, 0, 0.05, 0.02],
  [-0.18, 0.66, 0, 0.066, 0.024],
  [-0.32, 0.54, 0, 0.044, 0.014],
  [-0.43, 0.4, 0, 0.006, 0.004],
];
const NECK: readonly Joint[] = [
  [0.12, 0.7, 0, 0.056, 0.066],
  [0.2, 0.76, 0, 0.036, 0.042],
  [0.25, 0.83, 0, 0.026, 0.03],
  [0.235, 0.91, 0, 0.022, 0.025],
  [0.18, 0.98, 0, 0.02, 0.023],
  [0.145, 1.06, 0, 0.019, 0.022],
  [0.155, 1.14, 0, 0.019, 0.022],
  [0.2, 1.19, 0, 0.024, 0.027],
  [0.245, 1.195, 0, 0.026, 0.027],
  [0.285, 1.185, 0, 0.017, 0.017],
];
const SLEEPY: readonly Joint[] = [
  [0.12, 0.7, 0, 0.056, 0.066],
  [0.18, 0.735, 0, 0.046, 0.05],
  [0.215, 0.765, 0, 0.038, 0.04],
  [0.21, 0.8, 0, 0.033, 0.034],
  [0.17, 0.825, 0, 0.03, 0.032],
  [0.135, 0.85, 0, 0.027, 0.029],
  [0.14, 0.885, 0, 0.026, 0.028],
  [0.175, 0.91, 0, 0.027, 0.029],
  [0.215, 0.912, 0, 0.026, 0.027],
  [0.252, 0.9, 0, 0.017, 0.017],
];
const BILL: readonly Joint[] = [
  [0.27, 1.187, 0, 0.015, 0.016],
  [0.34, 1.172, 0, 0.01, 0.011],
  [0.45, 1.15, 0, 0.0015, 0.002],
];
const BILL_LOW: readonly Joint[] = [
  [0.238, 0.903, 0, 0.015, 0.016],
  [0.304, 0.876, 0, 0.01, 0.011],
  [0.408, 0.834, 0, 0.0015, 0.002],
];
const leg = (z: number, back: number): readonly Joint[] => [
  [0, 0.6, z, 0.026, 0.028],
  [-0.01, 0.5, z, 0.011, 0.012],
  [-0.022 - back * 0.5, 0.32, z, 0.0095, 0.0095],
  [0 - back * 0.25, 0.14, z, 0.0065, 0.0065],
  [0.012, 0, z, 0.0065, 0.0065],
];

/** Standing tall by day, and asleep with its neck drawn in by night: the shader goes between the two. */
export function egret(fine: boolean): BufferGeometry {
  const n = fine ? 1 : 0.6;
  // what it is made of (0 feathers, 1 bill, 2 legs), and how far it follows the head when it turns
  const parts: [readonly Joint[], readonly Joint[], number, number, (t: number) => number][] = [
    [BODY, BODY, 0, 26, () => 0],
    [PLUME, PLUME, 0, 18, () => 0],
    [NECK, SLEEPY, 0, 64, (t) => t ** 2.2],
    [BILL, BILL_LOW, 1, 8, () => 1],
    [leg(0.035, 0.03), leg(0.035, 0.03), 2, 16, () => 0],
    [leg(-0.035, -0.01), leg(-0.035, -0.01), 2, 16, () => 0],
  ];
  const pos: number[] = [];
  const nor: number[] = [];
  const tucked: number[] = [];
  const tuckedN: number[] = [];
  const part: number[] = [];
  const index: number[] = [];
  for (const [up, down, kind, steps, follow] of parts) {
    const along = Math.max(6, Math.round(steps * n));
    const around = kind === 2 ? 8 : 20;
    const [a, b] = [skin(up, along, around), skin(down, along, around)];
    const base = pos.length / 3;
    const all = (g: BufferGeometry, name: string) => g.getAttribute(name).array as Float32Array;
    pos.push(...all(a, "position"));
    nor.push(...all(a, "normal"));
    tucked.push(...all(b, "position"));
    tuckedN.push(...all(b, "normal"));
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= around; i++) part.push(kind, follow(j / along));
    index.push(...Array.from(a.index!.array, (v) => v + base));
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "tucked", tucked, 3);
  put(g, "tuckedN", tuckedN, 3);
  put(g, "part", part, 2);
  g.setIndex(index);
  return g;
}
