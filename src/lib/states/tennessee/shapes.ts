/*
 * What grows on the bald: the flame azalea, a tall open shrub whose flowers come in June, in every color from
 * yellow through orange to red, with threads twice as long as the flower; and the mountain oat grass round it.
 * Built here point by point; how they are lit and colored is in shaders.ts.
 */
import type { BufferGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, type V } from "../pieces";

/** What a piece is made of. The shader reads it from the first number of `tint`. */
export const WOOD = 0;
export const LEAF = 1;
export const PETAL = 2;
export const THREAD = 3;
/** A whole flower farther off, drawn by the shader on a flat piece. */
export const FLOWER = 4;
export const BLADE = 5;
export const SEED = 6;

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
/** Two numbers from 0 to 1 in one, for the shader: where a corner stands in the picture it draws there. */
const spot = (u: number, v: number) => Math.round(u * 200) + v * 0.99;

/** A stem through its joints, round, thinner toward its end. */
function stem(made: Pieces, path: readonly V[], thick: (k: number) => number, sides: number) {
  const rings = path.map((at, i) => {
    const d = unit(plus(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)], -1));
    const [e, f] = across(d);
    const r = thick(i / (path.length - 1));
    return Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const faces = plus(plus([0, 0, 0], e, Math.cos(a)), f, Math.sin(a));
      return { at: plus(at, faces, r), faces, spot: spot(k / sides, i / (path.length - 1)) };
    });
  });
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]];
      for (const three of [
        [a, b, c],
        [b, d, c],
      ])
        made.tri(
          three[0].at,
          three[1].at,
          three[2].at,
          WOOD,
          0.5,
          [three[0].faces, three[1].faces, three[2].faces],
          three.map((p) => p.spot)
        );
    }
}

/** An azalea leaf: a pointed oval, cupped a little, held out and up. The shader cuts its edge and draws its vein. */
function leaf(made: Pieces, next: () => number, at: V, out: V, long: number, parts: number) {
  const d = unit(out);
  const [side, up0] = across(d);
  const up: V = up0[1] < 0 ? [-up0[0], -up0[1], -up0[2]] : up0;
  const light = next();
  const droop = next() * 0.35;
  const wide = long * 0.21;
  const rows = Array.from({ length: parts + 1 }, (_, i) => {
    const k = i / parts;
    const mid = plus(plus(at, d, long * k), up, -droop * long * k * k);
    return [-1, 0, 1].map((hand) => ({
      at: plus(plus(mid, side, wide * hand), up, hand ? wide * 0.3 : 0),
      faces: unit(plus(plus(up, side, hand * -0.4), d, droop * k)),
      spot: spot(k, 0.5 + hand / 2),
    }));
  });
  for (let i = 0; i < parts; i++)
    for (let h = 0; h < 2; h++) {
      const [a, b, c, e] = [rows[i][h], rows[i][h + 1], rows[i + 1][h], rows[i + 1][h + 1]];
      for (const three of [
        [a, b, c],
        [b, e, c],
      ])
        made.tri(
          three[0].at,
          three[1].at,
          three[2].at,
          LEAF,
          light,
          [three[0].faces, three[1].faces, three[2].faces],
          three.map((p) => p.spot)
        );
    }
}

/** One flower close by: a narrow tube that opens into five pointed lobes, and the long threads that curve up out
 *  of it. The lobe that stands highest carries the flower's darker blotch. */
function bloom(made: Pieces, next: () => number, at: V, out: V, f: number) {
  const d = unit(out);
  const [e, g] = across(d);
  const turn = next() * 6.28;
  const on = (a: number, r: number, along: number): V =>
    plus(plus(plus(at, e, Math.cos(a) * r * f), g, Math.sin(a) * r * f), d, along * f);
  const faces = (a: number, tip: number): V =>
    unit(plus(plus(plus([0, 0, 0], e, Math.cos(a) * tip), g, Math.sin(a) * tip), d, 1 - tip * 0.4));
  // which lobe is uppermost
  let top = 0;
  for (let k = 1; k < 5; k++)
    if (on(turn + k * 1.2566, 1, 0)[1] > on(turn + top * 1.2566, 1, 0)[1]) top = k;
  for (let k = 0; k < 5; k++) {
    const a = turn + k * 1.2566;
    const light = k === top ? 1 : 0.25 + next() * 0.55;
    const half = 0.44;
    // the tube under this lobe
    const [t0, t1] = [on(a - 0.63, 0.07, 0), on(a + 0.63, 0.07, 0)];
    const [m0, m1] = [on(a - 0.63, 0.24, 0.92), on(a + 0.63, 0.24, 0.92)];
    const [f0, f1] = [faces(a - 0.63, 1), faces(a + 0.63, 1)];
    made.tri(t0, t1, m0, PETAL, light, [f0, f1, f0], [spot(0, 0), spot(0, 1), spot(0.4, 0)]);
    made.tri(t1, m1, m0, PETAL, light, [f1, f1, f0], [spot(0, 1), spot(0.4, 1), spot(0.4, 0)]);
    // the lobe: wide in its middle, pointed, its end turned back a little
    const [l, r] = [on(a - half, 0.66, 1.12), on(a + half, 0.66, 1.12)];
    const mid = on(a, 0.56, 1.02);
    const tip = on(a, 1.18, 1.0);
    const n = [faces(a, 0.2), faces(a - half, 0.5), faces(a + half, 0.5), faces(a, 0.8)] as const;
    const at = {
      m0: spot(0.4, 0),
      m1: spot(0.4, 1),
      mid: spot(0.68, 0.5),
      l: spot(0.7, 0),
      r: spot(0.7, 1),
    };
    made.tri(m0, mid, l, PETAL, light, [n[0], n[0], n[1]], [at.m0, at.mid, at.l]);
    made.tri(m0, m1, mid, PETAL, light, [n[0], n[0], n[0]], [at.m0, at.m1, at.mid]);
    made.tri(m1, r, mid, PETAL, light, [n[0], n[2], n[0]], [at.m1, at.r, at.mid]);
    made.tri(l, mid, tip, PETAL, light, [n[1], n[0], n[3]], [at.l, at.mid, spot(1, 0.5)]);
    made.tri(mid, r, tip, PETAL, light, [n[0], n[2], n[3]], [at.mid, at.r, spot(1, 0.5)]);
  }
  // five threads and the longer one in the middle, each with its dark end
  for (let k = 0; k < 6; k++) {
    const a = turn + k * 1.2566 + 0.6;
    const long = k === 5 ? 1.75 : 1.2 + next() * 0.3;
    const r = k === 5 ? 0 : 0.12;
    const curve = (t: number): V => {
      const p = on(a, r + t * 0.12, 0.5 + long * t);
      return [p[0], p[1] + f * 0.4 * t * t, p[2]];
    };
    const w = f * 0.016;
    for (const [from, to] of [
      [0, 0.55],
      [0.55, 1],
    ]) {
      const [p, q] = [curve(from), curve(to)];
      made.tri(plus(p, e, w), plus(p, e, -w), q, THREAD, 0.3);
      made.tri(plus(p, g, w), plus(p, g, -w), q, THREAD, 0.3);
    }
    const end = curve(1);
    made.tri(plus(end, e, w * 2.6), plus(end, g, w * 2.6), plus(end, e, -w * 2.6), THREAD, 1);
    made.tri(plus(end, e, -w * 2.6), plus(end, g, -w * 2.6), plus(end, e, w * 2.6), THREAD, 1);
  }
}

/** A flower farther off: one flat piece that faces out, on which the shader draws the five lobes. */
function card(made: Pieces, next: () => number, at: V, out: V, size: number) {
  const d = unit(out);
  const [e, f] = across(d);
  const light = 0.2 + next() * 0.8;
  const corner = ([u, v]: readonly number[]) =>
    plus(plus(plus(at, e, (u * 2 - 1) * size), f, (v * 2 - 1) * size), d, size * 0.9);
  for (const three of [
    [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
    [
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ])
    made.tri(
      corner(three[0]),
      corner(three[1]),
      corner(three[2]),
      FLOWER,
      light,
      [d, d, d],
      three.map(([u, v]) => spot(u, v))
    );
}

/**
 * A flame azalea, 1 high: several stems from one foot, each forking, and at every twig's end a ring of leaves
 * with a round head of flowers over it. "fine" is for the ones the visitor walks right past: every lobe and
 * thread is there. The others carry the same heads, each flower drawn on one flat piece.
 */
export function azalea(detail: "fine" | "plain"): BufferGeometry {
  const fine = detail === "fine";
  const made = new Pieces();
  const next = dice(fine ? 1791 : 1806);
  const stems = fine ? 10 : 7;
  const head = (tip: V, way: V) => {
    const up = unit(plus(way, [0, 1, 0], 0.9));
    const [e, g] = across(up);
    const leaves = fine ? 9 : 6;
    const spin = next() * 6.28;
    for (let k = 0; k < leaves; k++) {
      const a = spin + (k / leaves) * Math.PI * 2;
      const out = plus(
        plus(plus([0, 0, 0], e, Math.cos(a)), g, Math.sin(a)),
        up,
        0.18 + next() * 0.3
      );
      leaf(made, next, plus(tip, up, -0.012), out, 0.105 + next() * 0.04, fine ? 2 : 1);
    }
    // most twigs are in flower; a few carry only their leaves
    if (next() < 0.14) return;
    const flowers = fine ? 9 + Math.floor(next() * 3) : 7;
    for (let k = 0; k < flowers; k++) {
      const a = k * 2.399 + spin;
      const lean = k === 0 ? 0.05 : 0.55 + next() * 0.55;
      const out = unit(
        plus(
          plus(plus([0, 0, 0], e, Math.cos(a) * lean), g, Math.sin(a) * lean),
          up,
          1 - lean * 0.45
        )
      );
      const from = plus(tip, out, 0.012);
      if (fine) bloom(made, next, from, out, 0.04 + next() * 0.007);
      else card(made, next, from, out, 0.045 + next() * 0.01);
    }
  };
  for (let s = 0; s < stems; s++) {
    const a = ((s + next() * 0.5) / stems) * Math.PI * 2;
    const lean = 0.28 + next() * 0.3;
    const high = 0.5 + next() * 0.16;
    const bend = next() * 6;
    const joint = (k: number): V => [
      Math.cos(a + 0.2 * Math.sin(k * 4 + bend)) * (0.03 + lean * k ** 1.3),
      high * k ** 0.9,
      Math.sin(a + 0.2 * Math.sin(k * 4 + bend)) * (0.03 + lean * k ** 1.3),
    ];
    const main = Array.from({ length: fine ? 6 : 4 }, (_, i, n = fine ? 5 : 3) => joint(i / n));
    stem(made, main, (k) => 0.013 - k * 0.006, fine ? 6 : 4);
    const fork = joint(1);
    const twigs = s % 2 ? 3 : 4;
    for (let t = 0; t < twigs; t++) {
      const b = a + (t - (twigs - 1) / 2) * 0.85 + (next() - 0.5) * 0.5;
      const reach = 0.16 + next() * 0.14;
      const way: V = [Math.cos(b) * reach, 0.17 + next() * 0.2, Math.sin(b) * reach];
      const along = (k: number): V => {
        const p = plus(fork, way, k);
        return [p[0], p[1] + 0.05 * k * k, p[2]];
      };
      stem(
        made,
        fine ? [along(0), along(0.5), along(1)] : [along(0), along(1)],
        (k) => 0.0065 - k * 0.0035,
        fine ? 5 : 3
      );
      head(along(1), unit(way));
      // leaves part way along the twig as well
      const spin = next() * 6.28;
      for (let k = 0; k < (fine ? 4 : 3); k++) {
        const c = spin + k * 2.1;
        leaf(
          made,
          next,
          along(0.45),
          [Math.cos(c), 0.35, Math.sin(c)],
          0.12 + next() * 0.04,
          fine ? 2 : 1
        );
      }
    }
    // one low side twig on some stems, so the shrub is not bare below its crown
    for (const part of s % 2 ? [0.62] : [0.45, 0.75]) {
      const from = joint(part);
      const b = a + (next() - 0.5) * 1.6;
      const way: V = [Math.cos(b) * 0.2, 0.1 + next() * 0.08, Math.sin(b) * 0.2];
      stem(made, [from, plus(from, way)], (k) => 0.0055 - k * 0.003, 3);
      head(plus(from, way), unit(way));
    }
  }
  return made.done();
}

/** A tuft of mountain oat grass, 1 high: thin blades that lean out, and a few stalks with their hanging seeds. */
export function tuft(): BufferGeometry {
  const made = new Pieces();
  const next = dice(409);
  const blades = 11;
  for (let b = 0; b < blades; b++) {
    const a = b * 2.399 + next();
    const stalk = b % 4 === 0;
    const long = stalk ? 0.95 + next() * 0.1 : 0.5 + next() * 0.4;
    const lean = stalk ? 0.12 + next() * 0.1 : 0.25 + next() * 0.45;
    const wide = stalk ? 0.008 : 0.022 + next() * 0.012;
    const foot: V = [Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05];
    const side: V = [-Math.sin(a), 0, Math.cos(a)];
    const at = (k: number): V => [
      foot[0] + Math.cos(a) * lean * long * k * k,
      long * k * (1 - 0.18 * lean * k),
      foot[2] + Math.sin(a) * lean * long * k * k,
    ];
    const faces: V = unit([Math.cos(a), 0.5, Math.sin(a)]);
    const steps = [0, 0.4, 0.75, 1];
    for (let i = 0; i < 3; i++) {
      const [k0, k1] = [steps[i], steps[i + 1]];
      const [w0, w1] = [wide * (1 - k0 * 0.75), wide * (1 - k1 * 0.75) * (i === 2 ? 0 : 1)];
      const [p, q] = [at(k0), at(k1)];
      const three = (x: V, y: V, z: V, u: number[]) =>
        made.tri(x, y, z, BLADE, 0.5, [faces, faces, faces], u);
      three(plus(p, side, w0), plus(p, side, -w0), plus(q, side, w1), [
        spot(0, k0),
        spot(1, k0),
        spot(0, k1),
      ]);
      if (i < 2)
        three(plus(p, side, -w0), plus(q, side, -w1), plus(q, side, w1), [
          spot(1, k0),
          spot(1, k1),
          spot(0, k1),
        ]);
    }
    if (!stalk) continue;
    // oat grass hangs its seeds from the top of the stalk
    for (let n = 0; n < 5; n++) {
      const from = at(0.7 + n * 0.07);
      const out = a + (n % 2 ? 1.2 : -1.2);
      const hang: V = [Math.cos(out) * 0.035, -0.025, Math.sin(out) * 0.035];
      const end = plus(from, hang);
      const tip = plus(end, [Math.cos(out) * 0.02, -0.055, Math.sin(out) * 0.02]);
      const w: V = [-Math.sin(out) * 0.012, 0, Math.cos(out) * 0.012];
      made.tri(from, plus(end, w), plus(end, w, -1), SEED, 0.3);
      made.tri(plus(end, w), tip, plus(end, w, -1), SEED, 0.8);
    }
  }
  return made.done();
}
