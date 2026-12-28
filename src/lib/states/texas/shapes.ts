/*
 * What stands at Enchanted Rock: the live oak, bluebonnets (the state flower), granite boulders, and a northern
 * mockingbird (the state bird) on an oak branch. Built here point by point; how they are lit and colored is in
 * shaders.ts.
 */
import { BufferGeometry, SphereGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, put, skin, type Joint, type V } from "../pieces";
import { lumps } from "./land";

/** What a piece is made of. The shader reads it from the first number of `tint`. */
export const STONE = -1;
export const WOOD = 0;
export const LEAF = 1;
export const BLOOM = 2;
export const GREEN = 3;
/** One oak leaf close by, where a crown is only a blur of them. */
export const SPRIG = 4;

const plus = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** Two ways across a direction. */
const across = (d: V): [V, V] => {
  const e = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [e, cross(d, e)];
};

/** A round limb between two places, thinner at its far end. */
function stem(made: Pieces, from: V, to: V, thick: number, end = thick * 0.6, sides = 6) {
  const d = unit(plus(to, from, -1));
  const [e, f] = across(d);
  const ring = (at: V, r: number, k: number) => {
    const a = (k / sides) * Math.PI * 2;
    const faces = plus(plus([0, 0, 0], e, Math.cos(a)), f, Math.sin(a));
    return { at: plus(at, faces, r), faces };
  };
  for (let k = 0; k < sides; k++) {
    const [a, b, c, g] = [
      ring(from, thick, k),
      ring(from, thick, k + 1),
      ring(to, end, k),
      ring(to, end, k + 1),
    ];
    made.tri(a.at, b.at, c.at, WOOD, 0.5, [a.faces, b.faces, c.faces]);
    made.tri(b.at, g.at, c.at, WOOD, 0.5, [b.faces, g.faces, c.faces]);
  }
}

/** A tuft of live oak leaves: small, stiff and dark, a ragged round of them that faces `faces`. */
function tuft(made: Pieces, next: () => number, at: V, faces: V, size: number, light: number) {
  const [e, f] = across(faces);
  const points = 7;
  const edge = Array.from({ length: points }, (_, k) => {
    const a = ((k + next() * 0.6) / points) * Math.PI * 2;
    const r = size * (0.62 + next() * 0.6);
    return plus(
      plus(plus(at, e, Math.cos(a) * r), f, Math.sin(a) * r),
      faces,
      (next() - 0.5) * size * 0.5
    );
  });
  const mid = plus(at, faces, size * 0.3);
  // every corner faces out from the middle of the tree, so the crown is lit as one round thing
  const round = (p: V): V => unit(plus(faces, plus(p, at, -1), 0.6 / size));
  for (let k = 0; k < points; k++) {
    const [p, q] = [edge[k], edge[(k + 1) % points]];
    made.tri(mid, p, q, LEAF, light + (next() - 0.5) * 0.3, [faces, round(p), round(q)]);
  }
}

/** One live oak, 1 high and wider than that: a short thick trunk, long low boughs, and a broad crown. */
export function oak(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(1836);
  const fork: V = [0.02, 0.2, 0];
  stem(made, [0, -0.06, 0], fork, 0.075, 0.062, 8);
  const boughs = 6;
  for (let i = 0; i < boughs; i++) {
    const a = ((i + next() * 0.5) / boughs) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = 0.5 + next() * 0.25;
    const elbow: V = [c * reach * 0.42, 0.36 + next() * 0.06, s * reach * 0.42];
    const end: V = [c * reach, 0.43 + next() * 0.1, s * reach];
    stem(made, fork, elbow, 0.045, 0.032);
    stem(made, elbow, end, 0.032, 0.012);
  }
  const tufts = fine ? 210 : 110;
  const middle: V = [0, 0.38, 0];
  for (let i = 0; i < tufts; i++) {
    const a = i * 2.399 + next() * 0.5;
    const r = Math.sqrt((i + 0.5) / tufts);
    // a crown that is round on top, hangs low at its edge, and is shaded underneath
    const under = i % 6 === 0;
    const at: V = [
      Math.cos(a) * r * 0.9,
      (under ? 0.36 : 0.42 + 0.5 * (1 - r * r) ** 0.6 + (next() - 0.5) * 0.08) -
        Math.max(0, r - 0.72) * 0.55,
      Math.sin(a) * r * 0.9,
    ];
    const faces = unit(plus(plus(at, middle, -1), [0, under ? -0.5 : 0.35, 0]));
    tuft(
      made,
      next,
      at,
      faces,
      fine ? 0.14 : 0.18,
      under ? 0.12 : 0.3 + (1 - r) * 0.3 + next() * 0.3
    );
  }
  return made.done();
}

/** One bluebonnet, 1 high: a spike of blue flowers with a white tip, over leaves shaped like open hands. */
export function bluebonnet(fine: boolean): BufferGeometry {
  const made = new Pieces();
  const next = dice(1901);
  const up: V = [0, 1, 0];
  made.tri([-0.012, 0, 0], [0.012, 0, 0], [0, 0.6, 0], GREEN, 0.3, [up, up, up]);
  made.tri([0, 0, -0.012], [0, 0, 0.012], [0, 0.6, 0], GREEN, 0.3, [up, up, up]);
  const leaves = fine ? 6 : 4;
  for (let i = 0; i < leaves; i++) {
    const a = ((i + next() * 0.5) / leaves) * Math.PI * 2;
    const from: V = [0, 0.06 + next() * 0.3, 0];
    const palm: V = [Math.cos(a) * 0.2, from[1] + 0.1, Math.sin(a) * 0.2];
    made.tri(from, plus(palm, [0, 0.012, 0]), plus(palm, [0, -0.012, 0]), GREEN, 0.3);
    for (let k = 0; k < 5; k++) {
      const b = a + (k - 2) * 0.55;
      const tip: V = [
        palm[0] + Math.cos(b) * 0.13,
        palm[1] + 0.03 - Math.abs(k - 2) * 0.012,
        palm[2] + Math.sin(b) * 0.13,
      ];
      const side: V = [-Math.sin(b) * 0.022, 0, Math.cos(b) * 0.022];
      made.tri(plus(palm, side), plus(palm, side, -1), tip, GREEN, 0.45 + next() * 0.4);
    }
  }
  const flowers = fine ? 20 : 12;
  for (let i = 0; i < flowers; i++) {
    const k = i / (flowers - 1);
    const a = i * 2.399;
    const r = 0.105 * (1 - k * 0.72);
    const y = 0.5 + k * 0.48;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out: V = [c, 0.25, s];
    const heart: V = [c * r * 0.2, y, s * r * 0.2];
    const face: V = [c * r, y + 0.012, s * r];
    const wide: V = [-s * 0.05 * (1 - k * 0.5), 0, c * 0.05 * (1 - k * 0.5)];
    const light = k;
    // the banner stands up behind, the two wings cup forward under it
    const faces = unit(out);
    made.tri(
      plus(face, wide),
      plus(face, wide, -1),
      plus(face, [0, 0.085 * (1 - k * 0.4), 0]),
      BLOOM,
      light,
      [faces, faces, up]
    );
    made.tri(heart, plus(face, wide, 1.15), plus(face, wide, -1.15), BLOOM, light, [
      up,
      faces,
      faces,
    ]);
  }
  return made.done();
}

/** One granite boulder, about 1 across, rounded the way the dome itself is, with a flat side down. */
export function boulder(): BufferGeometry {
  const round = new SphereGeometry(1, 26, 18);
  const p = round.getAttribute("position");
  const pos: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // broken off along joints, then rounded by weather: flat faces with soft corners
    let r = 1;
    for (const [a, b, c, d] of [
      [0.12, 0.97, 0.1, 0.72],
      [0.92, 0.18, 0.3, 0.8],
      [-0.78, 0.28, 0.55, 0.76],
      [-0.3, 0.2, -0.92, 0.78],
      [0.5, -0.1, -0.85, 0.84],
    ]) {
      const on = x * a + y * b + z * c;
      if (on > 0.05) r = Math.min(r, (d / on) * 0.8 + 0.2);
    }
    r *= 0.94 + lumps(x * 2.2 + 5, z * 2.2 + y * 1.7) * 0.12;
    pos.push(x * r, Math.max(-0.28, y * r * 0.78), z * r);
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  g.setIndex(round.index);
  g.computeVertexNormals();
  put(g, "tint", Array.from({ length: p.count }, () => [STONE, 0.5, 0]).flat(), 3);
  round.dispose();
  return g;
}

/** The oak branch the mockingbird sits on, reaching in from the right: the bird's feet are at the origin. */
export function perch(): BufferGeometry {
  const made = new Pieces();
  const next = dice(41);
  const along: V[] = [
    [2.1, -0.5, 0.12],
    [1.3, -0.2, 0.05],
    [0.6, -0.04, 0],
    [0, 0, 0],
    [-0.4, 0.07, 0.03],
    [-0.72, 0.2, 0.06],
  ];
  for (let i = 0; i < along.length - 1; i++)
    stem(made, along[i], along[i + 1], 0.04 - i * 0.006, 0.034 - i * 0.006, 8);
  const twigs: [number, V][] = [
    [5, [-0.95, 0.3, 0.1]],
    [4, [-0.6, -0.16, 0.16]],
    [2, [0.7, 0.36, -0.16]],
    [1, [1.1, 0.16, 0.3]],
    [1, [1.5, 0.3, -0.2]],
    [2, [0.45, -0.34, 0.14]],
    [0, [1.9, -0.1, 0.24]],
    [4, [-0.5, 0.42, -0.1]],
  ];
  for (const [from, to] of twigs) {
    stem(made, along[from], to, 0.013, 0.006);
    // leaves all along a twig, each one its own
    for (let k = 0; k < 7; k++) {
      const at = plus(along[from], plus(to, along[from], -1), 0.3 + k * 0.12);
      const a = k * 2.399 + next();
      const out = unit([Math.cos(a), 0.25 + next() * 0.5, Math.sin(a) * 0.9]);
      const [side] = across(out);
      const long = 0.16 + next() * 0.06;
      const light = 0.3 + next() * 0.6;
      // an oval, a little folded along its middle
      const on = (k: number, hand: number): V =>
        plus(
          plus(plus(at, out, long * k), side, long * 0.24 * hand * Math.sin(Math.PI * k ** 0.8)),
          [0, 1, 0],
          hand ? 0.012 : 0
        );
      for (const hand of [-1, 1])
        for (let part = 0; part < 4; part++) {
          const [k0, k1] = [part / 4, (part + 1) / 4];
          made.tri(on(k0, 0), on(k0, hand), on(k1, hand), SPRIG, light);
          made.tri(on(k0, 0), on(k1, hand), on(k1, 0), SPRIG, light);
        }
    }
  }
  return made.done();
}

/* ---- the mockingbird: bill toward +x, its feet at the origin. Slim, long in the tail and the leg. ---- */
const BODY: readonly Joint[] = [
  [-0.19, 0.118, 0, 0.01, 0.009],
  [-0.14, 0.138, 0, 0.04, 0.034],
  [-0.07, 0.172, 0, 0.068, 0.066],
  [0, 0.216, 0, 0.08, 0.086],
  [0.055, 0.272, 0, 0.076, 0.082],
  [0.088, 0.328, 0, 0.063, 0.065],
  [0.106, 0.376, 0, 0.055, 0.056],
  [0.118, 0.418, 0, 0.05, 0.051],
  [0.12, 0.455, 0, 0.031, 0.032],
  [0.114, 0.472, 0, 0.005, 0.006],
];
const BILL: readonly Joint[] = [
  [0.158, 0.41, 0, 0.018, 0.02],
  [0.2, 0.405, 0, 0.011, 0.012],
  [0.25, 0.39, 0, 0.001, 0.002],
];
const TAIL: readonly Joint[] = [
  [-0.12, 0.152, 0, 0.03, 0.02],
  [-0.27, 0.075, 0, 0.034, 0.011],
  [-0.45, -0.04, 0, 0.04, 0.008],
  [-0.62, -0.15, 0, 0.037, 0.004],
];
const wing = (z: number): readonly Joint[] => [
  [0.05, 0.288, z * 0.8, 0.018, 0.028],
  [-0.015, 0.246, z, 0.02, 0.06],
  [-0.11, 0.176, z * 0.92, 0.016, 0.048],
  [-0.21, 0.104, z * 0.6, 0.009, 0.02],
  [-0.28, 0.058, z * 0.4, 0.003, 0.004],
];
const leg = (z: number): readonly Joint[] => [
  [0, 0.17, z, 0.026, 0.026],
  [-0.012, 0.1, z, 0.009, 0.009],
  [0.004, 0.035, z, 0.0062, 0.0062],
  [0.036, 0.022, z, 0.008, 0.0055],
];

/** `part`: what it is made of (0 body, 1 wing, 2 bill, 3 leg, 4 tail) and how far it turns with the head. */
export function mockingbird(fine: boolean): BufferGeometry {
  const parts: [readonly Joint[], number, number, (t: number) => number][] = [
    [BODY, 0, 40, (t) => Math.max(0, (t - 0.55) / 0.45) ** 0.8],
    [BILL, 2, 8, () => 1],
    [TAIL, 4, 12, () => 0],
    [wing(0.08), 1, 18, () => 0],
    [wing(-0.08), 1, 18, () => 0],
    [leg(0.03), 3, 10, () => 0],
    [leg(-0.03), 3, 10, () => 0],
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
    g.dispose();
  }
  const g = new BufferGeometry();
  put(g, "position", pos, 3);
  put(g, "normal", nor, 3);
  put(g, "part", part, 2);
  g.setIndex(index);
  return g;
}
