/*
 * What grows in the orchard: a peach tree, pruned open in the middle the way growers do it, and one branch close
 * by, each with its flowers, its leaves and its fruit all there from the start. Every flower, leaf and peach knows
 * where it grows from (`heart`), and the shader opens or drops it with the season. And the eastern tiger
 * swallowtail, Georgia's butterfly. Built here point by point; how they are lit and colored is in shaders.ts.
 */
import type { BufferGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, type V } from "../pieces";

/** What a piece is made of. The shader reads it from the first number of `tint`. */
export const WOOD = 0;
export const LEAF = 1;
export const PETAL = 2;
export const PEACH = 3;
export const THREAD = 4;
/** A whole flower far off, drawn by the shader on a flat piece. */
export const FLOWER = 5;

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

/** A limb along its joints, round and smooth; the picture on it is its bark, round it and along it. */
function limb(made: Pieces, path: readonly V[], thick: (k: number) => number, sides: number) {
  made.heart = path[0];
  let e: V = [0, 0, 0];
  let far = 0;
  const rings = path.map((at, i) => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const d = unit(plus(b, a, -1));
    // carried on from the joint before, so the limb does not twist
    if (i) e = unit(plus(e, d, -(e[0] * d[0] + e[1] * d[1] + e[2] * d[2])));
    else [e] = across(d);
    const f = cross(d, e);
    if (i) far += Math.hypot(...plus(at, path[i - 1], -1));
    const r = thick(i / (path.length - 1));
    return Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const out = plus([0, 0, 0], e, Math.cos(a));
      const faces = plus(out, f, Math.sin(a));
      return { at: plus(at, faces, r), faces, spot: spot(k / sides, Math.min(1, far / 2.6)) };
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

/** A blossom on a tree: one flat piece, on which the shader draws the five petals. */
function flower(made: Pieces, next: () => number, at: V, out: V, size: number) {
  made.heart = at;
  const d = unit(out);
  const [e, f] = across(d);
  const light = next();
  const corner = ([u, v]: readonly number[]) =>
    plus(plus(plus(at, e, (u * 2 - 1) * size), f, (v * 2 - 1) * size), d, size * 0.2);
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

/** A blossom close by: five round petals, a little cupped, and the threads in the middle. */
function blossom(made: Pieces, next: () => number, at: V, out: V, size: number) {
  made.heart = at;
  const d = unit(out);
  const [e, f] = across(d);
  const turn = next() * 6.28;
  const on = (a: number, r: number, lift: number): V =>
    plus(
      plus(plus(at, e, Math.cos(a) * r * size), f, Math.sin(a) * r * size),
      d,
      (lift + 0.12) * size
    );
  const cup = 0.2 + next() * 0.35;
  for (let k = 0; k < 5; k++) {
    const a = turn + (k / 5) * Math.PI * 2;
    const light = 0.35 + next() * 0.5;
    // narrow at its foot, round at its end, with a small notch
    const edge: [number, number, number][] = [
      [-0.16, 0.22, 0.03],
      [-0.52, 0.55, 0.13],
      [-0.55, 0.82, 0.24],
      [-0.27, 1.04, 0.3],
      [0, 0.99, 0.26],
      [0.27, 1.04, 0.3],
      [0.55, 0.82, 0.24],
      [0.52, 0.55, 0.13],
      [0.16, 0.22, 0.03],
    ];
    const mid = on(a, 0.62, cup * 0.3);
    for (let i = 0; i < edge.length - 1; i++) {
      const [p, q] = [edge[i], edge[i + 1]].map(([b, r, l]) => on(a + b, r, l * (cup * 3)));
      made.tri(mid, p, q, PETAL, light + (i % 2) * 0.03);
    }
    made.tri(mid, on(a + 0.16, 0.22, 0.03), on(a - 0.16, 0.22, 0.03), PETAL, 0.02);
  }
  for (let k = 0; k < 14; k++) {
    const a = k * 2.399;
    const r = 0.12 + 0.3 * next();
    const tip = on(a, r, 0.5 + next() * 0.22);
    made.tri(on(a - 0.5, 0.03, 0), on(a + 0.5, 0.03, 0), tip, THREAD, 0.2);
    made.tri(
      plus(tip, e, 0.035 * size),
      plus(tip, f, 0.05 * size),
      plus(tip, e, -0.035 * size),
      THREAD,
      1
    );
  }
}

/** A peach leaf: long, narrow, folded a little along its middle, and it hangs. The shader draws its edge and its
 *  veins: along it, and across it from one side to the other. */
function leaf(made: Pieces, next: () => number, at: V, out: V, long: number, parts: number) {
  made.heart = at;
  const d = unit(out);
  const [side, up] = across(d);
  const light = next();
  const droop = 0.3 + next() * 0.55;
  const wide = long * 0.15;
  const mid = (k: number): V => {
    const p = plus(at, d, long * k * (1 - droop * 0.22 * k));
    return [p[0], p[1] - droop * long * k * k, p[2]];
  };
  const rows = Array.from({ length: parts + 1 }, (_, i) => {
    const k = i / parts;
    const over = unit(plus(up[1] < 0 ? ([-up[0], -up[1], -up[2]] as V) : up, d, droop * k * 1.5));
    return [-1, 0, 1].map((hand) => ({
      at: plus(plus(mid(k), side, wide * hand), over, hand ? wide * 0.4 : 0),
      faces: unit(plus(over, side, hand * -0.45)),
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

/** A peach, hanging from `at`: round, with its cleft and the hollow round its stem. */
function peach(made: Pieces, next: () => number, at: V, size: number, wide: number, high: number) {
  made.heart = at;
  const turn = next() * 6.28;
  const blush = next();
  const heart: V = [at[0], at[1] - size * 0.92, at[2]];
  const skin = (i: number, j: number): V => {
    const a = (i / wide) * Math.PI * 2;
    const b = (j / high) * Math.PI;
    const cleft = Math.exp(-(((a > Math.PI ? a - Math.PI * 2 : a) / 0.2) ** 2)) * Math.sin(b);
    const hollow = Math.exp(-((b / 0.34) ** 2)) * 0.2;
    const r = size * (1 - cleft * 0.075 - hollow);
    // a small point at the bottom
    const tip = Math.exp(-(((Math.PI - b) / 0.22) ** 2)) * 0.07 * size;
    return [
      heart[0] + Math.cos(a + turn) * Math.sin(b) * r * 1.03,
      heart[1] + Math.cos(b) * r - tip,
      heart[2] + Math.sin(a + turn) * Math.sin(b) * r * 1.03,
    ];
  };
  const faces = (i: number, j: number): V => {
    const [u, v] = [skin(i + 0.4, j), skin(i - 0.4, j)];
    const [p, q] = [skin(i, Math.min(high, j + 0.4)), skin(i, Math.max(0, j - 0.4))];
    const n = cross(
      [u[0] - v[0], u[1] - v[1], u[2] - v[2]],
      [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
    );
    if (Math.hypot(...n) < 1e-9) return [0, j ? -1 : 1, 0];
    return unit(n);
  };
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const at4 = [
        [i, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ] as const;
      const [a, b, c, d] = at4.map(([x, y]) => skin(x, y));
      const [na, nb, nc, nd] = at4.map(([x, y]) => faces(x, y));
      if (j) made.tri(a, b, c, PEACH, blush, [na, nb, nc]);
      if (j < high - 1) made.tri(b, d, c, PEACH, blush, [nb, nd, nc]);
    }
}

/** A peach tree, 1 high: a short trunk, limbs that spread like a bowl, and shoots along them. "far" is for the
 *  trees no one comes close to: the same tree, with fewer and larger flowers and leaves. */
export function tree(detail: "fine" | "plain" | "far"): BufferGeometry {
  const fine = detail === "fine";
  const full = detail !== "far";
  const made = new Pieces();
  const next = dice(1732);
  const trunk: V[] = [
    [0, -0.06, 0],
    [0, 0.0, 0],
    [0.006, 0.09, 0.004],
    [0.012, 0.2, 0],
    [0.012, 0.235, 0],
  ];
  // closed at its top, among the limbs
  limb(made, trunk, (k) => (k < 1 ? 0.034 + 0.03 * (1 - k) ** 5 : 0.004), full ? 9 : 6);
  const limbs = 5;
  for (let i = 0; i < limbs; i++) {
    const a = ((i + next() * 0.4) / limbs) * Math.PI * 2;
    const reach = 0.36 + next() * 0.08;
    const bend = next() * 6;
    const joint = (k: number): V => {
      const b = a + 0.16 * Math.sin(k * 5 + bend);
      return [
        Math.cos(b) * reach * k ** 0.85 + 0.012,
        0.17 + 0.55 * k ** 1.1 + 0.02 * Math.sin(k * 8 + bend),
        Math.sin(b) * reach * k ** 0.85,
      ];
    };
    const joints = Array.from({ length: full ? 8 : 5 }, (_, k, n = full ? 7 : 4) => joint(k / n));
    limb(made, joints, (k) => 0.026 - k * 0.02, full ? 7 : 5);
    // the limb itself flowers from half way out
    const shoots = 9;
    for (let j = 0; j < shoots; j++) {
      const k = 0.34 + 0.66 * (j / (shoots - 1));
      const from = joint(k);
      const b = a + (next() - 0.5) * 2.8;
      const long = 0.17 + next() * 0.13;
      const way = unit([Math.cos(b) * 0.8, 0.45 + next() * 0.75, Math.sin(b) * 0.8]);
      const along = (t: number): V => {
        const p = plus(from, way, long * t);
        return [p[0], p[1] + 0.03 * t * t, p[2]];
      };
      limb(
        made,
        full ? [along(0), along(0.5), along(1)] : [along(0), along(1)],
        (t) => 0.0062 - t * 0.0038,
        full ? 4 : 3
      );
      const flowers = fine ? 34 : full ? 22 : 15;
      for (let n = 0; n < flowers; n++) {
        const spin = n * 2.399 + j;
        const out: V = [Math.cos(spin), 0.2 + next() * 0.7, Math.sin(spin)];
        const at = plus(along(0.02 + (n / flowers) * 0.98), out, 0.006 + next() * 0.016);
        flower(made, next, at, out, (fine ? 0.0165 : full ? 0.02 : 0.025) + next() * 0.007);
      }
      const leaves = fine ? 21 : full ? 14 : 10;
      for (let n = 0; n < leaves; n++) {
        const spin = n * 2.399 + j * 1.3;
        const out: V = [Math.cos(spin), 0.15 + next() * 0.5, Math.sin(spin)];
        const at = along(0.04 + (n / leaves) * 0.96);
        leaf(
          made,
          next,
          at,
          out,
          (fine ? 0.074 : full ? 0.086 : 0.1) + next() * 0.03,
          fine ? 3 : full ? 2 : 1
        );
      }
      if (j % 2 === 0 || next() < 0.3)
        peach(
          made,
          next,
          plus(along(0.3 + next() * 0.4), [0, -0.008, 0]),
          0.0225,
          full ? 10 : 6,
          full ? 7 : 4
        );
    }
  }
  return made.done();
}

/** The branch close by, reaching in from the right: its end is at the origin, about 2 long. */
export function branch(): BufferGeometry {
  const made = new Pieces();
  const next = dice(88);
  const way: V[] = [
    [3.1, 0.92, 0.3],
    [2.3, 0.62, 0.16],
    [1.62, 0.44, 0.06],
    [1.0, 0.24, 0],
    [0.44, 0.1, 0.03],
    [0, 0, 0],
    [-0.36, -0.12, 0.04],
  ];
  limb(made, bent(way, 4), (k) => 0.058 - k * 0.047, 11);
  const twigs: [V, V][] = [
    [way[5], [-0.62, -0.02, 0.12]],
    [way[4], [0.08, 0.42, -0.14]],
    [way[4], [0.2, -0.34, 0.16]],
    [way[3], [0.74, 0.72, 0.12]],
    [way[3], [0.62, -0.22, -0.18]],
    [way[2], [1.3, 0.94, -0.12]],
    [way[2], [1.24, 0.02, 0.2]],
  ];
  for (const [n, [from, to]] of twigs.entries()) {
    const d = plus(to, from, -1);
    const on = (t: number): V => {
      const p = plus(from, d, t);
      return [p[0], p[1] + 0.09 * Math.sin(t * Math.PI) * (n % 2 ? 1 : -1), p[2]];
    };
    limb(made, [0, 0.25, 0.5, 0.75, 1].map(on), (t) => 0.019 - t * 0.012, 7);
    const flowers = 9;
    for (let k = 0; k < flowers; k++) {
      const spin = k * 2.399 + n;
      const out: V = [
        Math.cos(spin) * 0.8,
        0.35 + Math.sin(spin) * 0.7,
        0.55 + 0.5 * Math.sin(spin * 1.7),
      ];
      const at = plus(on(0.12 + (k / (flowers - 1)) * 0.88), out, 0.03);
      blossom(made, next, at, out, 0.088 + next() * 0.026);
    }
    for (let k = 0; k < 10; k++) {
      const spin = k * 2.399 + n * 1.7;
      const out: V = [Math.cos(spin), 0.25 + next() * 0.3, Math.sin(spin) * 0.9];
      leaf(made, next, on(0.12 + (k / 9) * 0.88), out, 0.34 + next() * 0.12, 7);
    }
  }
  for (const [x, y, z, size] of [
    [0.02, -0.02, 0.05, 0.155],
    [0.4, 0.07, 0.08, 0.17],
    [0.66, -0.16, -0.05, 0.145],
    [1.02, 0.22, 0.07, 0.165],
    [-0.44, -0.14, 0.08, 0.14],
    [1.56, 0.4, 0.1, 0.17],
  ])
    peach(made, next, [x, y, z], size, 34, 22);
  return made.done();
}

/** More joints between a few, on a smooth curve through them. */
function bent(way: readonly V[], each: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < way.length - 1; i++) {
    const [a, b, c, d] = [
      way[Math.max(0, i - 1)],
      way[i],
      way[i + 1],
      way[Math.min(way.length - 1, i + 2)],
    ];
    for (let k = 0; k < each; k++) {
      const t = k / each;
      out.push(
        [0, 1, 2].map(
          (n) =>
            b[n] +
            0.5 *
              t *
              (c[n] -
                a[n] +
                t * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + t * (3 * (b[n] - c[n]) + d[n] - a[n])))
        ) as V
      );
    }
  }
  return [...out, way[way.length - 1]];
}

/** Half a tiger swallowtail, its body along x with the head at +x, wings out over +z; the shader makes the other
 *  half and folds them. `tint.x` is 1 on the hind wing and 2 on the body. */
export function butterfly(): BufferGeometry {
  const made = new Pieces();
  const flat = (
    rim: readonly [number, number][],
    root: [number, number],
    part: number,
    lift: number
  ) => {
    // rings from the root out, so the wing can bend
    const rings = 5;
    const at = (i: number, k: number): V => [
      root[0] + (rim[i][0] - root[0]) * (k / rings),
      lift,
      root[1] + (rim[i][1] - root[1]) * (k / rings),
    ];
    for (let i = 0; i < rim.length - 1; i++)
      for (let k = 0; k < rings; k++) {
        const light = (k + 0.5) / rings;
        if (k) made.tri(at(i, k), at(i + 1, k), at(i, k + 1), part, light);
        made.tri(at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), part, light);
      }
  };
  flat(
    [
      [0.16, 0.02],
      [0.34, 0.2],
      [0.5, 0.42],
      [0.6, 0.62],
      [0.6, 0.72],
      [0.5, 0.75],
      [0.36, 0.7],
      [0.2, 0.62],
      [0.06, 0.55],
      [-0.02, 0.42],
      [-0.02, 0.02],
    ],
    [0.07, 0.015],
    0,
    0.004
  );
  flat(
    [
      [0.05, 0.02],
      [0.04, 0.3],
      [-0.02, 0.46],
      [-0.13, 0.52],
      [-0.24, 0.47],
      [-0.33, 0.39],
      [-0.41, 0.35],
      [-0.55, 0.36],
      [-0.6, 0.32],
      [-0.55, 0.28],
      [-0.42, 0.27],
      [-0.4, 0.19],
      [-0.3, 0.08],
      [-0.14, 0.015],
    ],
    [0.0, 0.012],
    1,
    0
  );
  // the body: head, chest and tail, round
  const body: [number, number][] = [
    [0.21, 0.004],
    [0.185, 0.024],
    [0.15, 0.02],
    [0.11, 0.036],
    [0.03, 0.036],
    [-0.03, 0.022],
    [-0.14, 0.024],
    [-0.27, 0.004],
  ];
  for (let i = 0; i < body.length - 1; i++)
    for (let k = 0; k < 8; k++) {
      const p = (j: number, m: number): V => {
        const a = (m / 8) * Math.PI;
        return [body[j][0], Math.cos(a) * body[j][1], Math.sin(a) * body[j][1]];
      };
      made.tri(p(i, k), p(i, k + 1), p(i + 1, k), 2, 0.5);
      made.tri(p(i, k + 1), p(i + 1, k + 1), p(i + 1, k), 2, 0.5);
    }
  return made.done();
}
