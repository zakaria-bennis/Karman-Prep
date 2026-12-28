/*
 * What stands at the Cahaba shoals: the Cahaba lily, which grows in the running water, the hardwoods and longleaf
 * pines of the banks, and a great blue heron. Built here point by point; how they are lit and colored is in
 * shaders.ts.
 */
import { BufferGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, put, skin, type Joint, type V } from "../pieces";

/** What a piece is made of. The shader reads it from the first number of `tint`. */
export const WOOD = 0;
export const FOLIAGE = 1;
export const LEAF = 2;
export const PETAL = 3;
export const ANTHER = 4;
export const NEEDLE = 5;

const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (v: V): V => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** Two ways across a direction. */
function sides(n: V): [V, V] {
  const e = unit(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [e, cross(n, e)];
}

/** A round stem between two places, thinner at its far end. */
function stem(made: Pieces, from: V, to: V, thick: number, end: number, kind = WOOD, around = 5) {
  const [e, f] = sides(unit(plus(to, from, -1)));
  const ring = (at: V, r: number, k: number): V => {
    const a = (k / around) * Math.PI * 2;
    return plus(plus(at, e, Math.cos(a) * r), f, Math.sin(a) * r);
  };
  const out = (k: number): V => {
    const a = ((k + 0.5) / around) * Math.PI * 2;
    return unit(plus(plus([0, 0, 0], e, Math.cos(a)), f, Math.sin(a)));
  };
  for (let k = 0; k < around; k++) {
    const light = 0.3 + 0.4 * (k / around);
    const n: [V, V, V] = [out(k), out(k), out(k)];
    made.tri(ring(from, thick, k), ring(to, end, k), ring(from, thick, k + 1), kind, light, n);
    made.tri(ring(from, thick, k + 1), ring(to, end, k), ring(to, end, k + 1), kind, light, n);
  }
}

/** One Cahaba lily flower at `at`, facing `n`: a white cup with a toothed rim, six long thin petals behind it,
 *  and six stamens that stand out of the cup. */
function flower(made: Pieces, next: () => number, at: V, n: V, size: number, fine: boolean) {
  const [e, f] = sides(n);
  const spot = (angle: number, r: number, lift: number): V =>
    plus(
      plus(plus(at, e, Math.cos(angle) * r * size), f, Math.sin(angle) * r * size),
      n,
      lift * size
    );
  const heart = spot(0, 0, -0.22);
  const teeth = 12;
  const turn = next() * 6.28;
  const rim = (k: number) =>
    spot(turn + (k / teeth) * Math.PI * 2, k % 2 ? 0.46 : 0.55, k % 2 ? 0.26 : 0.34);
  for (let k = 0; k < teeth; k++)
    made.tri(heart, rim(k), rim(k + 1), PETAL, 0.82 + 0.18 * next(), undefined, [1, 0, 0]);
  for (let k = 0; k < 6; k++) {
    const a = turn + ((k + 0.5) / 6) * Math.PI * 2;
    // long and narrow, falling back a little at the tip
    const long = 1.25 + next() * 0.25;
    const tip = spot(a + (next() - 0.5) * 0.2, long, -0.1 - next() * 0.3);
    const [left, right] = [spot(a - 0.11, long * 0.5, 0.06), spot(a + 0.11, long * 0.5, 0.06)];
    const base = spot(a, 0.1, -0.1);
    made.tri(base, left, right, PETAL, 0.55 + 0.2 * next(), undefined, [0.5, 0, 0]);
    made.tri(left, tip, right, PETAL, 0.7 + 0.3 * next());
    if (!fine) continue;
    const a2 = turn + (k / 6) * Math.PI * 2;
    const [foot, head] = [spot(a2, 0.5, 0.3), spot(a2, 0.78, 0.8)];
    made.tri(
      spot(a2 - 0.07, 0.5, 0.3),
      spot(a2 + 0.07, 0.5, 0.3),
      head,
      PETAL,
      0.5,
      undefined,
      [0.6, 0.6, 0.2]
    );
    made.tri(
      head,
      plus(head, plus(foot, head, -1), -0.22),
      spot(a2 + 0.12, 0.9, 0.84),
      ANTHER,
      0.6 + 0.4 * next()
    );
  }
}

/** One clump of Cahaba lilies, about 1 high: strap leaves that arch out of the water and a few tall stalks, each
 *  with flowers open at its top. Its foot is at the origin, under the water. */
export function lily(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(513);
  const leaves = fine ? 15 : 10;
  for (let i = 0; i < leaves; i++) {
    const a = ((i + next() * 0.7) / leaves) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const long = 0.5 + next() * 0.4;
    const arch = 0.5 + next() * 1.0;
    const wide = 0.02 + next() * 0.012;
    const light = 0.2 + next() * 0.6;
    const parts = fine ? 5 : 4;
    let [r, h, lean] = [0.02 + next() * 0.04, -0.05, 0.12 + next() * 0.2];
    let before: [V, V] | null = null;
    for (let k = 0; k <= parts; k++) {
      const w = wide * (k === parts ? 0 : 1 - 0.5 * (k / parts) ** 2);
      const here: [V, V] = [
        [c * r - s * w, h, s * r + c * w],
        [c * r + s * w, h, s * r - c * w],
      ];
      if (before) {
        const shade = light + (k / parts) * 0.25;
        made.tri(before[0], before[1], here[0], LEAF, shade);
        if (w) made.tri(before[1], here[1], here[0], LEAF, shade + 0.1);
      }
      before = here;
      r += Math.sin(lean) * (long / parts);
      h += Math.cos(lean) * (long / parts);
      lean += (arch * 1.5) / parts;
    }
  }
  const stalks = fine ? 4 : 3;
  for (let i = 0; i < stalks; i++) {
    const a = (i / stalks) * Math.PI * 2 + next() * 1.5;
    const high = 0.74 + next() * 0.26;
    const lean = 0.05 + next() * 0.14;
    const foot: V = [Math.cos(a) * 0.03, -0.05, Math.sin(a) * 0.03];
    const top: V = [Math.cos(a) * high * lean, high, Math.sin(a) * high * lean];
    stem(made, foot, top, 0.0065, 0.005, LEAF, 4);
    const open = (fine ? 2 : 1) + (next() < 0.6 ? 1 : 0);
    for (let k = 0; k < open; k++) {
      const b = a + (k / open) * Math.PI * 2 + next() * 0.9;
      const n = unit([Math.cos(b) * 0.9, 0.42 + next() * 0.4, Math.sin(b) * 0.9]);
      const at = plus(top, n, 0.07);
      stem(made, top, plus(at, n, -0.02), 0.004, 0.004, LEAF, 3);
      flower(made, next, at, n, 0.085 + next() * 0.02, fine);
    }
  }
  return made.done();
}

/** A ball of leaves round `at`: big dark ones inside, so little sky shows through, and loose ones over them that
 *  catch the light. `crown` is the middle of the whole tree, which the light is worked out from. */
function bough(made: Pieces, next: () => number, at: V, r: number, crown: V, leaves: number) {
  const round = (p: V): V => unit(plus(unit(plus(p, at, -1)), unit(plus(p, crown, -1)), 0.8));
  for (let i = 0; i < leaves; i++) {
    const d = unit([next() - 0.5, next() * 1.3 - 0.45, next() - 0.5]);
    // two layers: the inner one is of bigger pieces, fills the bough and is in its shade
    const inner = i % 5 < 3;
    const p = plus(
      at,
      [d[0], d[1] * 0.85, d[2]],
      r * (inner ? 0.3 + next() * 0.5 : 0.82 + next() * 0.46)
    );
    const [e, f] = sides(
      unit(plus(d, [next() - 0.5, next() - 0.5, next() - 0.5], inner ? 0.3 : 0.9))
    );
    const size = r * (inner ? 0.24 + next() * 0.16 : 0.11 + next() * 0.1);
    const n = round(p);
    const light =
      (inner ? 0.1 : 0.3) + (inner ? 0.22 : 0.7) * next() * (0.4 + 0.6 * Math.max(0, d[1] + 0.3));
    // a leaf: pointed at both ends
    const [tip, tail, left, right] = [
      plus(p, e, size),
      plus(p, e, -size),
      plus(p, f, size * (inner ? 0.9 : 0.5)),
      plus(p, f, -size * (inner ? 0.9 : 0.5)),
    ];
    made.tri(tip, left, right, FOLIAGE, light, [n, n, n]);
    made.tri(tail, right, left, FOLIAGE, light * 0.9, [n, n, n]);
  }
}

/** A hardwood of the river bank, 1 high: a short trunk that forks, under a wide crown of boughs. `brush` is the
 *  same tree for the thickets at the water's edge, where it is small and many: fewer boughs, fewer leaves. */
export function hardwood(fine: boolean, brush = false): BufferGeometry {
  const made = new Pieces();
  const next = dice(77);
  const crown: V = [0, 0.64, 0];
  stem(made, [0, -0.04, 0], [0.012, 0.36, 0.006], 0.03, 0.022);
  const boughs = brush ? (fine ? 5 : 4) : fine ? 8 : 7;
  for (let i = 0; i < boughs; i++) {
    const a = i * 2.399 + next() * 0.5;
    const up = i === 0 ? 1 : (next() - 0.35) * 1.3;
    const out = i === 0 ? 0 : 0.17 + next() * 0.1;
    const at: V = [
      Math.cos(a) * out,
      crown[1] + up * 0.2 + (i === 0 ? 0.02 : 0),
      Math.sin(a) * out,
    ];
    if (i % 2 === 0) stem(made, [0.012, 0.34, 0.006], plus(at, [0, -0.04, 0]), 0.016, 0.006);
    bough(
      made,
      next,
      at,
      (brush ? 0.19 : 0.15) + next() * 0.06,
      crown,
      brush ? (fine ? 60 : 45) : fine ? 100 : 70
    );
  }
  return made.done();
}

/** A longleaf pine, 1 high: a tall bare trunk and, at the end of each upturned branch, a ball of long needles. */
export function pine(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(1819);
  stem(made, [0, -0.04, 0], [0.004, 0.93, 0], 0.017, 0.006);
  const tufts: V[] = [[0.004, 0.96, 0]];
  const branches = fine ? 13 : 9;
  for (let i = 0; i < branches; i++) {
    const a = i * 2.399 + next();
    const h = 0.56 + 0.36 * (i / branches);
    const long = (0.2 - 0.1 * (i / branches)) * (0.7 + next() * 0.5);
    const elbow: V = [Math.cos(a) * long * 0.7, h + long * 0.1, Math.sin(a) * long * 0.7];
    const tip: V = [Math.cos(a) * long, h + long * 0.5, Math.sin(a) * long];
    stem(made, [0, h - 0.02, 0], elbow, 0.007, 0.005, WOOD, 4);
    stem(made, elbow, tip, 0.005, 0.004, WOOD, 4);
    tufts.push(tip, plus(elbow, [0, 0.025, 0]));
    if (next() < 0.6)
      tufts.push(plus(tip, [Math.cos(a + 1.3) * 0.04, -0.01, Math.sin(a + 1.3) * 0.04]));
  }
  for (const at of tufts) {
    const needles = fine ? 30 : 18;
    for (let k = 0; k < needles; k++) {
      const d = unit([next() - 0.5, next() * 1.1 - 0.38, next() - 0.5]);
      const long = 0.032 + next() * 0.02;
      const [e] = sides(d);
      const n = unit(plus(d, [0, 0.6, 0]));
      made.tri(
        plus(at, e, 0.0045),
        plus(at, e, -0.0045),
        plus(at, d, long),
        NEEDLE,
        0.2 + next() * 0.8,
        [n, n, n]
      );
    }
  }
  return made.done();
}

/* ---- the great blue heron: bill toward +x, standing, its feet at the origin ---- */
const BODY: readonly Joint[] = [
  [-0.4, 0.6, 0, 0.008, 0.01],
  [-0.3, 0.63, 0, 0.045, 0.04],
  [-0.16, 0.685, 0, 0.082, 0.082],
  [-0.02, 0.74, 0, 0.094, 0.104],
  [0.09, 0.8, 0, 0.08, 0.09],
  [0.155, 0.86, 0, 0.052, 0.058],
  [0.19, 0.91, 0, 0.032, 0.036],
];
const NECK: readonly Joint[] = [
  [0.165, 0.875, 0, 0.038, 0.042],
  [0.24, 0.955, 0, 0.031, 0.034],
  [0.255, 1.045, 0, 0.026, 0.028],
  [0.2, 1.115, 0, 0.023, 0.025],
  [0.155, 1.185, 0, 0.022, 0.024],
  [0.165, 1.255, 0, 0.024, 0.026],
  [0.215, 1.3, 0, 0.028, 0.03],
];
const HEAD: readonly Joint[] = [
  [0.185, 1.288, 0, 0.022, 0.026],
  [0.245, 1.308, 0, 0.031, 0.035],
  [0.305, 1.302, 0, 0.026, 0.028],
  [0.345, 1.296, 0, 0.015, 0.017],
];
const BILL: readonly Joint[] = [
  [0.325, 1.298, 0, 0.015, 0.018],
  [0.42, 1.286, 0, 0.01, 0.012],
  [0.535, 1.268, 0, 0.001, 0.002],
];
const PLUME: readonly Joint[] = [
  [0.285, 1.338, 0, 0.012, 0.007],
  [0.19, 1.332, 0, 0.011, 0.007],
  [0.07, 1.275, 0, 0.003, 0.003],
];
const leg = (z: number): readonly Joint[] => [
  [-0.01, 0.69, z, 0.024, 0.03],
  [0.02, 0.54, z, 0.011, 0.012],
  [0.065, 0.38, z, 0.0075, 0.0075],
  [0.03, 0.19, z, 0.0065, 0.0065],
  [0.02, -0.02, z, 0.0065, 0.0065],
];
/** A folded wing: from the shoulder back to a point past the tail. */
const wing = (z: number): readonly Joint[] => [
  [0.15, 0.845, z * 0.55, 0.012, 0.03],
  [0.06, 0.8, z, 0.022, 0.07],
  [-0.1, 0.725, z * 1.05, 0.022, 0.078],
  [-0.27, 0.645, z * 0.8, 0.016, 0.05],
  [-0.45, 0.565, z * 0.35, 0.004, 0.008],
];
/** The long loose feathers of its chest. */
const BIB: readonly Joint[] = [
  [0.2, 0.9, 0, 0.03, 0.02],
  [0.2, 0.83, 0, 0.034, 0.024],
  [0.165, 0.74, 0, 0.022, 0.018],
  [0.13, 0.66, 0, 0.003, 0.004],
];

/** `part`: what it is made of (0 body, 1 neck and head, 2 bill, 3 leg, 4 the black plume, 5 wing, 6 chest
 *  feathers) and how far it moves with the neck. */
export function heron(fine: boolean): BufferGeometry {
  const parts: [readonly Joint[], number, number, (t: number) => number][] = [
    [BODY, 0, 30, () => 0],
    [NECK, 1, 36, (t) => t ** 1.3],
    [HEAD, 1, 12, () => 1],
    [BILL, 2, 8, () => 1],
    [PLUME, 4, 8, () => 1],
    [wing(0.082), 5, 20, () => 0],
    [wing(-0.082), 5, 20, () => 0],
    [BIB, 6, 10, () => 0],
    [leg(0.04), 3, 14, () => 0],
    [leg(-0.04), 3, 14, () => 0],
  ];
  const [pos, nor, part, index]: number[][] = [[], [], [], []];
  for (const [joints, kind, steps, follow] of parts) {
    const along = Math.round(steps * (fine ? 1 : 0.7));
    const around = kind === 3 ? 6 : fine ? 22 : 14;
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
