/*
 * What stands at Blackwater Falls: red spruce, boulders, the great rhododendron (West Virginia's flower) and a
 * cardinal (its bird). Built here point by point; how they are lit and colored is in shaders.ts.
 */
import { BufferGeometry, SphereGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, put, skin, type Joint, type V } from "../pieces";
import { lumps } from "./land";

/** What a piece is made of: wood, needles, leaf, petal. The shader reads it from the first number of `tint`. */
export const WOOD = 0;
export const NEEDLE = 1;
export const LEAF = 2;
export const PETAL = 3;

/** One red spruce, 1 high: tiers of boughs that dip and lift again at their tips. */
export function spruce(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(91);
  for (let i = 0; i < 5; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 5) * Math.PI * 2);
    const foot = (t: number): V => [Math.cos(t) * 0.014, -0.05, Math.sin(t) * 0.014];
    made.tri(foot(a), [0, 0.96, 0], foot(b), WOOD, 0.4);
  }
  const tiers = fine ? 21 : 14;
  for (let t = 0; t < tiers; t++) {
    const h = 0.13 + 0.84 * (t / (tiers - 1)) ** 0.92;
    const reach = (0.19 * (1 - h) ** 0.72 + 0.012) * (0.86 + next() * 0.3);
    const boughs = fine ? 9 : 7;
    for (let i = 0; i < boughs; i++) {
      const a = ((i + next() * 0.7 + (t % 2) * 0.5) / boughs) * Math.PI * 2;
      const long = reach * (0.72 + next() * 0.42);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const light = next();
      const spine = (k: number): V => [
        c * long * k,
        h - long * (0.62 * k - 0.34 * k * k) - 0.004,
        s * long * k,
      ];
      const parts = fine ? 4 : 3;
      for (let k = 0; k < parts; k++) {
        const [from, to] = [spine(k / parts), spine((k + 1) / parts)];
        const wide = long * (0.3 - 0.05 * k);
        for (const hand of [-1, 1]) {
          // a spray of needles off each side, hanging a little
          const tip: V = [
            to[0] - s * wide * hand,
            (from[1] + to[1]) / 2 - long * 0.13,
            to[2] + c * wide * hand,
          ];
          made.tri(from, to, tip, NEEDLE, light * 0.6 + (k / parts) * 0.4);
        }
      }
    }
  }
  return made.done();
}

/** One stone, about 1 across, with a flat side down. */
export function boulder(): BufferGeometry {
  const round = new SphereGeometry(1, 30, 20);
  const p = round.getAttribute("position");
  const pos: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // cut by a few planes, as sandstone breaks, then worn
    let r = 1;
    for (const [a, b, c, d] of [
      [0.2, 0.96, 0.1, 0.62],
      [0.86, 0.3, 0.4, 0.8],
      [-0.7, 0.35, 0.62, 0.78],
      [-0.5, 0.2, -0.84, 0.8],
      [0.45, -0.1, -0.88, 0.84],
    ]) {
      const on = x * a + y * b + z * c;
      if (on > 0.05) r = Math.min(r, d / on);
    }
    r *= 0.95 + lumps(x * 3 + 5, z * 3 + y * 2) * 0.12;
    pos.push(x * r, Math.max(-0.3, y * r * 0.8), z * r);
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  g.setIndex(round.index);
  g.computeVertexNormals();
  put(g, "tint", Array.from({ length: p.count }, () => [-1, 0.5, 0]).flat(), 3);
  round.dispose();
  return g;
}

const turned = (v: V, a: number): V => [
  v[0] * Math.cos(a) - v[2] * Math.sin(a),
  v[1],
  v[0] * Math.sin(a) + v[2] * Math.cos(a),
];
const plus = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Leaves in a wheel at the end of a stem, long and leathery, drooping, and on some of them a round of flowers. */
function whorl(made: Pieces, next: () => number, at: V, size: number, flowers: boolean) {
  const leaves = 8;
  for (let i = 0; i < leaves; i++) {
    const a = ((i + next() * 0.4) / leaves) * Math.PI * 2;
    const long = size * (0.85 + next() * 0.35);
    const droop = 0.18 + next() * 0.4;
    const light = 0.25 + next() * 0.6;
    const spot = (k: number, off: number): V =>
      plus(
        at,
        turned(
          [long * k, long * (0.16 * k - droop * k * k) + Math.abs(off) * long * 0.35, off * long],
          a
        )
      );
    const widths = [0.03, 0.12, 0.135, 0.09, 0];
    for (let k = 0; k < 4; k++) {
      const [p, q] = [k / 4 + 0.04, (k + 1) / 4 + 0.04];
      for (const hand of [-1, 1]) {
        const shade = light + (hand > 0 ? 0.12 : 0);
        made.tri(spot(p, 0), spot(q, 0), spot(p, widths[k] * hand), LEAF, shade);
        if (widths[k + 1])
          made.tri(
            spot(q, 0),
            spot(q, widths[k + 1] * hand),
            spot(p, widths[k] * hand),
            LEAF,
            shade
          );
      }
    }
  }
  if (!flowers) return;
  const round = 15;
  for (let i = 0; i < round; i++) {
    // points spread evenly over the upper part of a ball
    const up = 1 - (i / round) * 1.05;
    const a = i * 2.399;
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    const out: V = [Math.cos(a) * flat, up, Math.sin(a) * flat];
    const r = size * 0.36;
    const heart = plus(at, [out[0] * r, size * 0.16 + out[1] * r, out[2] * r]);
    // two ways across the flower's face
    const l = Math.hypot(out[2], out[0]) || 1;
    const e: V = l < 0.05 ? [1, 0, 0] : [out[2] / l, 0, -out[0] / l];
    const f: V = [
      out[1] * e[2] - out[2] * e[1],
      out[2] * e[0] - out[0] * e[2],
      out[0] * e[1] - out[1] * e[0],
    ];
    const wide = size * 0.175;
    const spot = (angle: number, k: number, lift: number): V => {
      const [c, s] = [Math.cos(angle) * wide * k, Math.sin(angle) * wide * k];
      return [0, 1, 2].map((n) => heart[n] + e[n] * c + f[n] * s + out[n] * wide * lift) as V;
    };
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2 + i;
      const [left, right, tip] = [
        spot(b - 0.5, 0.8, 0.42),
        spot(b + 0.5, 0.8, 0.42),
        spot(b, 1.1, 0.5),
      ];
      made.tri(heart, left, right, PETAL, 0.25 + 0.3 * next());
      made.tri(left, tip, right, PETAL, 0.75 + 0.25 * next());
    }
  }
}

/** A round stem between two places, thinner at its far end. */
function stem(made: Pieces, from: V, to: V, thick: number, end = thick * 0.6) {
  const d = [0, 1, 2].map((n) => to[n] - from[n]);
  const l = Math.hypot(...d) || 1;
  const [x, y, z] = d.map((n) => n / l);
  // two ways across it
  const e: V = Math.abs(y) > 0.9 ? [1, 0, 0] : [z, 0, -x];
  const f: V = [y * e[2] - z * e[1], z * e[0] - x * e[2], x * e[1] - y * e[0]];
  const ring = (at: V, r: number, k: number): V => {
    const [c, s] = [Math.cos((k / 6) * Math.PI * 2) * r, Math.sin((k / 6) * Math.PI * 2) * r];
    return [0, 1, 2].map((n) => at[n] + e[n] * c + f[n] * s) as V;
  };
  for (let k = 0; k < 6; k++) {
    const light = 0.3 + 0.12 * k;
    made.tri(ring(from, thick, k), ring(from, thick, k + 1), ring(to, end, k), WOOD, light);
    made.tri(ring(from, thick, k + 1), ring(to, end, k + 1), ring(to, end, k), WOOD, light);
  }
}

/** A rhododendron bush about 1 high: a dome of leaf wheels, in bloom. */
export function bush(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(407);
  const ends = fine ? 44 : 28;
  for (let i = 0; i < ends; i++) {
    const a = i * 2.399 + next() * 0.4;
    const out = Math.sqrt((i + 0.5) / ends) * 0.95;
    const at: V = [
      Math.cos(a) * out,
      0.9 - out * out * 0.72 + (next() - 0.5) * 0.26,
      Math.sin(a) * out,
    ];
    stem(made, [at[0] * 0.5, at[1] * 0.4, at[2] * 0.5], at, 0.008);
    whorl(made, next, at, 0.36, next() < 0.36);
  }
  return made.done();
}

/** The branch the cardinal sits on, reaching in from the right: its foot is at the origin. */
export function perch(): BufferGeometry {
  const made = new Pieces();
  const next = dice(29);
  const along: V[] = [
    [1.9, -0.62, 0.1],
    [1.2, -0.3, 0.04],
    [0.55, -0.075, 0],
    [0, 0, 0],
    [-0.36, 0.05, 0.02],
    [-0.62, 0.13, 0.05],
  ];
  for (let i = 0; i < along.length - 1; i++)
    stem(made, along[i], along[i + 1], 0.036 - i * 0.005, 0.031 - i * 0.005);
  whorl(made, next, along[5], 0.3, true);
  const twigs: [number, V, boolean][] = [
    [2, [0.62, 0.3, -0.14], true],
    [1, [1.02, 0.12, 0.3], false],
    [1, [1.34, 0.22, -0.2], true],
    [2, [0.4, -0.34, 0.16], false],
    [0, [1.72, -0.2, 0.22], true],
    [3, [-0.24, -0.26, 0.1], false],
  ];
  for (const [from, to, flowers] of twigs) {
    stem(made, along[from], to, 0.014);
    whorl(made, next, to, 0.29, flowers);
  }
  return made.done();
}

/* ---- the cardinal: beak toward +x, its feet at the origin ---- */
const BODY: readonly Joint[] = [
  [-0.2, 0.1, 0, 0.012, 0.01],
  [-0.15, 0.125, 0, 0.05, 0.042],
  [-0.08, 0.165, 0, 0.088, 0.086],
  [0, 0.215, 0, 0.106, 0.112],
  [0.06, 0.275, 0, 0.1, 0.108],
  [0.092, 0.335, 0, 0.08, 0.084],
  [0.108, 0.385, 0, 0.069, 0.071],
  [0.116, 0.43, 0, 0.058, 0.06],
  [0.112, 0.468, 0, 0.034, 0.036],
  [0.104, 0.486, 0, 0.006, 0.008],
];
const CREST: readonly Joint[] = [
  [0.14, 0.445, 0, 0.03, 0.02],
  [0.1, 0.485, 0, 0.03, 0.034],
  [0.055, 0.522, 0, 0.018, 0.024],
  [0.012, 0.55, 0, 0.003, 0.003],
];
const BILL: readonly Joint[] = [
  [0.163, 0.408, 0, 0.032, 0.036],
  [0.2, 0.402, 0, 0.02, 0.026],
  [0.24, 0.386, 0, 0.001, 0.002],
];
const TAIL: readonly Joint[] = [
  [-0.12, 0.145, 0, 0.034, 0.024],
  [-0.24, 0.05, 0, 0.04, 0.014],
  [-0.38, -0.075, 0, 0.047, 0.011],
  [-0.47, -0.155, 0, 0.044, 0.005],
];
const wing = (z: number): readonly Joint[] => [
  [0.055, 0.29, z * 0.8, 0.02, 0.03],
  [-0.01, 0.245, z, 0.022, 0.066],
  [-0.1, 0.17, z * 0.92, 0.018, 0.052],
  [-0.2, 0.088, z * 0.62, 0.01, 0.022],
  [-0.27, 0.028, z * 0.4, 0.003, 0.004],
];
const leg = (z: number): readonly Joint[] => [
  [0.0, 0.17, z, 0.03, 0.03],
  [-0.012, 0.115, z, 0.011, 0.011],
  [0.002, 0.08, z, 0.0075, 0.0075],
  [0.032, 0.07, z, 0.009, 0.007],
];

/** `part`: what it is made of (0 body, 1 wing and tail, 2 bill, 3 leg) and how far it turns with the head. */
export function cardinal(fine: boolean): BufferGeometry {
  const parts: [readonly Joint[], number, number, (t: number) => number][] = [
    [BODY, 0, 40, (t) => Math.max(0, (t - 0.55) / 0.45) ** 0.8],
    [CREST, 0, 14, () => 1],
    [BILL, 2, 8, () => 1],
    [TAIL, 1, 12, () => 0],
    [wing(0.088), 1, 18, () => 0],
    [wing(-0.088), 1, 18, () => 0],
    [leg(0.034), 3, 10, () => 0],
    [leg(-0.034), 3, 10, () => 0],
  ];
  const [pos, nor, part, index]: number[][] = [[], [], [], []];
  for (const [joints, kind, steps, follow] of parts) {
    const along = Math.round(steps * (fine ? 1 : 0.7));
    const around = kind === 3 ? 6 : fine ? 28 : 18;
    const g = skin(joints, along, around);
    const base = pos.length / 3;
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    for (let j = 0; j <= along; j++)
      for (let i = 0; i <= around; i++) part.push(kind, follow(j / along));
    index.push(...Array.from(g.index!.array, (v) => v + base));
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "part", part, 2);
  g.setIndex(index);
  return g;
}
