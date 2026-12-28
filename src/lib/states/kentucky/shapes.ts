/*
 * What stands in the pasture, built point by point: the plank fence and its gate, the barn, the tulip poplar and
 * the simpler trees far off, the long grass under the fence, and the goldenrod. How they are lit and colored is in
 * shaders.ts; where they stand is in land.ts.
 */
import type { BufferGeometry } from "three";
import { dice } from "../numbers";
import { Pieces, type V } from "../pieces";
import { BARN, fence, GATE, ground, path, POPLAR, posts } from "./land";

/** What a piece of something solid is made of. The shader reads it from the first number of `tint`. */
export const PAINT = 0;
export const WALL = 1;
export const END = 2;
export const ROOF = 3;
export const BARK = 4;
export const IRON = 5;
/** What a piece of a plant is. */
export const BLADE = 0;
export const STEM = 1;
export const LEAF = 2;
export const PLUME = 3;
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
const across = (d: V): [V, V] => {
  const e = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  return [e, cross(d, e)];
};
/** Two numbers from 0 to 1 in one, for the shader: where a corner stands in the picture it draws there. */
const spot = (u: number, v: number) =>
  Math.round(Math.min(1, Math.max(0, u)) * 200) + Math.min(1, Math.max(0, v)) * 0.99;

/** A flat face with four corners, facing `n`. `uv` says where each corner is in the face's own picture. */
function face(
  made: Pieces,
  [a, b, c, d]: readonly [V, V, V, V],
  n: V,
  kind: number,
  light = 0.5,
  uv: readonly [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]
) {
  const s = uv.map(([u, v]) => spot(u, v));
  made.tri(a, b, c, kind, light, [n, n, n], [s[0], s[1], s[2]]);
  made.tri(a, c, d, kind, light, [n, n, n], [s[0], s[2], s[3]]);
}
/** A squared timber from `a` to `b`: `e` and `f` are half its two thicknesses, as directions. */
function beam(made: Pieces, a: V, b: V, e: V, f: V, kind: number, light = 0.5) {
  const corner = (at: V, i: number, j: number) => plus(plus(at, e, i), f, j);
  for (const [i, j, n] of [
    [1, 0, e],
    [-1, 0, plus([0, 0, 0], e, -1)],
    [0, 1, f],
    [0, -1, plus([0, 0, 0], f, -1)],
  ] as [number, number, V][]) {
    const [p, q] = i ? [i, 1] : [1, j];
    const [r, s] = i ? [i, -1] : [-1, j];
    face(
      made,
      [corner(a, p, q), corner(a, r, s), corner(b, r, s), corner(b, p, q)],
      unit(n),
      kind,
      light
    );
  }
  // its far end, for a post's top
  const top = unit(plus(b, a, -1));
  face(
    made,
    [corner(b, 1, 1), corner(b, -1, 1), corner(b, -1, -1), corner(b, 1, -1)],
    top,
    kind,
    light + 0.2
  );
}

const HIGH = 1.42;
/** Where the four planks are nailed, from the grass up. */
export const PLANKS = [0.36, 0.66, 0.96, 1.26] as const;

/** A run of plank fence over these posts' places. The planks are nailed to the walker's side. */
function run(made: Pieces, line: readonly [number, number][], side: V, far = false) {
  const foot = ([x, z]: readonly [number, number]): V => [x, ground(x, z), z];
  line.forEach((at, i) => {
    const base = foot(at);
    if (!far || i % 2 === 0)
      beam(
        made,
        plus(base, [0, -0.2, 0]),
        plus(base, [0, HIGH, 0]),
        [0.062, 0, 0],
        [0, 0, 0.062],
        PAINT,
        0.5
      );
    const next = line[i + 1];
    if (!next) return;
    const to = foot(next);
    const along = unit(plus(to, base, -1));
    const out = unit(cross(along, [0, 1, 0]));
    // the planks stand a little proud of the post, on `side`
    const proud = (out[0] * side[0] + out[2] * side[2] > 0 ? 1 : -1) * 0.078;
    for (const high of PLANKS) {
      const lift: V = [out[0] * proud, high, out[2] * proud];
      beam(
        made,
        plus(base, lift),
        plus(to, lift),
        [0, 0.072, 0],
        plus([0, 0, 0], out, 0.016),
        PAINT,
        0.42 + high * 0.1
      );
    }
  });
}

/** The long fence, the cross fence with its open gate, and the fences of the fields beyond. */
export function fences(): BufferGeometry {
  const made = new Pieces();
  run(made, posts(), [-1, 0, 0]);
  // the cross fence: from the long fence to the gateway, and on from the gateway's other post
  const mid = path(GATE);
  const line = (from: number, to: number, z: (x: number) => number, step = 2.44) => {
    const n = Math.max(1, Math.round(Math.abs(to - from) / step));
    return Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const x = from + ((to - from) * i) / n;
      return [x, z(x)];
    });
  };
  run(
    made,
    line(fence(GATE), mid + 1.7, () => GATE),
    [0, 0, 1]
  );
  run(
    made,
    line(mid - 1.7, -52, (x) => GATE + (x - mid + 1.7) * 0.12),
    [0, 0, 1]
  );
  // the gate, swung open away from the walker: five bars and a brace
  const hinge: V = [mid - 1.7, ground(mid - 1.7, GATE), GATE];
  const swing = unit([-0.55, 0, -1]);
  const end = plus(hinge, swing, 3.2);
  end[1] = ground(end[0], end[2]);
  for (const high of [0.3, 0.55, 0.8, 1.05, 1.3])
    beam(
      made,
      plus(hinge, [0, high, 0]),
      plus(end, [0, high, 0]),
      [0, 0.022, 0],
      [0.022 * swing[2], 0, -0.022 * swing[0]],
      IRON
    );
  for (const k of [0, 0.5, 1]) {
    const at = plus(hinge, plus(end, hinge, -1), k);
    beam(made, plus(at, [0, 0.28, 0]), plus(at, [0, 1.32, 0]), [0.022, 0, 0], [0, 0, 0.022], IRON);
  }
  // far fields: long runs seen as thin white lines
  run(
    made,
    line(fence(-78), 70, (x) => -64 - (x - 10) * 0.2, 3.2),
    [0, 0, 1],
    true
  );
  run(
    made,
    line(-52, -90, (x) => GATE - 6.5 - (x + 52) * 0.5, 3.2),
    [0, 0, 1],
    true
  );
  run(
    made,
    line(-90, 6, (x) => -84 + Math.sin(x * 0.05) * 3, 3.2),
    [0, 0, 1],
    true
  );
  run(
    made,
    Array.from({ length: 15 }, (_, i): [number, number] => {
      const z = -20 - i * 3.2;
      return [44 + Math.sin(z * 0.07) * 2, z];
    }),
    [-1, 0, 0],
    true
  );
  return made.done();
}

/** The barn: long white walls, a dark roof, and three cupolas along its ridge. Stall windows down each side and a
 *  wide door in each end are the shader's to draw, from where each corner says it is. */
export function barn(): BufferGeometry {
  const made = new Pieces();
  const [L, W, H, R] = [15, 6.5, 5, 9.4];
  const [bx, bz, turn] = BARN;
  const by = ground(bx, bz) - 0.3;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const put = ([x, y, z]: V): V => [bx + x * c - z * s, by + y, bz + x * s + z * c];
  const dir = ([x, y, z]: V): V => [x * c - z * s, y, x * s + z * c];
  const wall = (corners: [V, V, V, V], n: V, kind: number, uv?: [number, number][]) =>
    face(made, corners.map(put) as [V, V, V, V], dir(n), kind, 0.5, uv);
  for (const side of [1, -1]) {
    wall(
      [
        [-L, 0, W * side],
        [L, 0, W * side],
        [L, H, W * side],
        [-L, H, W * side],
      ],
      [0, 0, side],
      WALL
    );
    // the gable end: a wall and the triangle over it, drawn as one picture
    const x = L * side;
    wall(
      [
        [x, 0, -W],
        [x, 0, W],
        [x, H, W],
        [x, H, -W],
      ],
      [side, 0, 0],
      END,
      [
        [0, 0],
        [1, 0],
        [1, H / R],
        [0, H / R],
      ]
    );
    const peak = [
      [x, H, -W],
      [x, H, W],
      [x, R, 0],
    ].map((p) => put(p as V)) as [V, V, V];
    const n = dir([side, 0, 0]);
    made.tri(...peak, END, 0.5, [n, n, n], [spot(0, H / R), spot(1, H / R), spot(0.5, 1)]);
    // the roof on this side, with its eaves
    const [o, e] = [0.7, 0.55];
    const slope = unit([0, W, (R - H) * side]);
    const drop = ((R - H) / W) * e;
    wall(
      [
        [-L - o, H - drop, (W + e) * side],
        [L + o, H - drop, (W + e) * side],
        [L + o, R, 0],
        [-L - o, R, 0],
      ],
      slope,
      ROOF
    );
  }
  // cupolas: a small louvred box and a pointed cap
  for (const x of [-8.5, 0, 8.5]) {
    const [r, top] = [0.9, R + 1.5];
    for (const [nx, nz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [tx, tz] = [-nz, nx];
      const at = (k: number, y: number): V => [x + nx * r + tx * r * k, y, nz * r + tz * r * k];
      wall([at(-1, R - 0.9), at(1, R - 0.9), at(1, top), at(-1, top)], [nx, 0, nz], PAINT);
      const cap = [at(-1.25, top), at(1.25, top), [x, top + 1.25, 0]].map((p) => put(p as V)) as [
        V,
        V,
        V,
      ];
      const n = dir(unit([nx, 0.9, nz]));
      made.tri(...cap, ROOF, 0.5, [n, n, n], [spot(0, 0), spot(1, 0), spot(0.5, 1)]);
    }
  }
  return made.done();
}

/** A limb through its joints, round, thinner toward its end. */
function limb(made: Pieces, way: readonly V[], thick: (k: number) => number, sides: number) {
  const rings = way.map((at, i) => {
    const d = unit(plus(way[Math.min(way.length - 1, i + 1)], way[Math.max(0, i - 1)], -1));
    const [e, f] = across(d);
    const r = thick(i / (way.length - 1));
    return Array.from({ length: sides + 1 }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const faces = plus(plus([0, 0, 0], e, Math.cos(a)), f, Math.sin(a));
      return { at: plus(at, faces, r), faces, spot: spot(k / sides, Math.min(1, at[1] / 20)) };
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
          BARK,
          0.5,
          [three[0].faces, three[1].faces, three[2].faces],
          three.map((p) => p.spot)
        );
    }
}

/** A cluster of leaves in a crown: where its middle is, from the foot of the tree, and how big. */
export type Cluster = readonly [x: number, y: number, z: number, r: number];
/** How wide a crown is at each height, 0 at its foot to 1 at its top. */
type Profile = (k: number) => number;
/** A tulip poplar's crown is tall and comes to a rounded point; the trunk is bare a long way up. */
const POPLAR_CROWN = {
  from: 5.6,
  to: 19.5,
  wide: 5.6,
  shape: ((k) => Math.sin(Math.PI * k ** 0.62) ** 0.75) as Profile,
};
/** The far ones are broad, round pasture trees. */
const ROUND_CROWN = {
  from: 3.4,
  to: 13,
  wide: 6.6,
  shape: ((k) => Math.sin(Math.PI * k ** 0.8) ** 0.6) as Profile,
};

function crown(next: () => number, count: number, of: typeof POPLAR_CROWN): Cluster[] {
  const out: Cluster[] = [];
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const k = 0.04 + next() * 0.93;
    const reach = of.wide * of.shape(k);
    // most of the leaves are out where the light is
    const r = reach * (0.42 + 0.58 * next() ** 0.45);
    const a = next() * 6.2832;
    const at: V = [Math.cos(a) * r, of.from + (of.to - of.from) * k, Math.sin(a) * r];
    const size = 1.05 + next() * 0.65;
    if (
      out.some((c) => Math.hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]) < (c[3] + size) * 0.42)
    )
      continue;
    out.push([...at, size]);
  }
  return out;
}

/** A tree: its trunk and limbs, and the crown as sprigs of leaves on flat pieces, which the shader cuts out.
 *  `fine` is the one the walker passes under. */
function tree(seed: number, fine: boolean, of: typeof POPLAR_CROWN) {
  const next = dice(seed);
  const wood = new Pieces();
  const leaves = new Pieces();
  const clusters = crown(next, fine ? 170 : 46, of);
  const top = of.to - 1.2;
  const lean = (y: number): V => [
    Math.sin(y * 0.21 + seed) * 0.16,
    y,
    Math.cos(y * 0.17 + seed) * 0.14,
  ];
  const girth = of.wide * 0.105;
  limb(
    wood,
    Array.from({ length: 12 }, (_, i) => lean(-0.3 + (top + 0.3) * (i / 11) ** 1.1)),
    // the foot flares into the roots
    (k) => girth * (1 - k * 0.86) * (1 + 0.55 * Math.exp(-k * 26)),
    fine ? 12 : 7
  );
  clusters.forEach(([x, y, z, r], i) => {
    // a limb to every third cluster, leaving the trunk lower than where it arrives
    if (i % (fine ? 3 : 5) === 0) {
      const out = Math.hypot(x, z);
      const from = lean(Math.max(of.from - 1.2, y - out * (0.5 + next() * 0.3)));
      const bend: V = [x * 0.5, from[1] + (y - from[1]) * 0.72, z * 0.5];
      const way = [
        from,
        plus(from, plus(bend, from, -1), 0.5),
        bend,
        plus(bend, plus([x, y, z], bend, -1), 0.6),
        [x, y, z] as V,
      ];
      const thick = 0.045 + out * 0.03;
      limb(wood, way, (k) => thick * (1 - k * 0.8), fine ? 6 : 4);
    }
    const sprigs = fine ? 17 : 8;
    const centre: V = [x, y, z];
    const reach = of.wide * of.shape((y - of.from) / (of.to - of.from)) + 0.01;
    for (let n = 0; n < sprigs; n++) {
      const off = unit([next() - 0.5, next() - 0.5, next() - 0.5]);
      const at = plus(centre, off, r * (0.35 + 0.65 * next()));
      // a sprig faces out of the crown, more or less
      const faces = unit(
        plus(
          unit([at[0], (at[1] - (of.from + of.to) / 2) * 0.6, at[2]]),
          [next() - 0.5, next() - 0.2, next() - 0.5],
          0.9
        )
      );
      const [e, f] = across(faces);
      const roll = next() * 6.2832;
      const size = (fine ? 0.5 : 1.15) * (0.8 + next() * 0.5);
      const u = plus(plus([0, 0, 0], e, Math.cos(roll) * size), f, Math.sin(roll) * size);
      const v = plus(plus([0, 0, 0], e, -Math.sin(roll) * size), f, Math.cos(roll) * size);
      const corners = [
        plus(plus(at, u, -1), v, -1),
        plus(plus(at, u), v, -1),
        plus(plus(at, u), v),
        plus(plus(at, u, -1), v),
      ] as [V, V, V, V];
      // how much light a sprig gets: less inside the crown and underneath, more on the side the sun is on
      const depth = Math.min(1, Math.hypot(at[0], at[2]) / reach);
      const sunward =
        (at[0] * 0.55 + (at[1] - (of.from + of.to) / 2) * 0.62 - at[2] * 0.56) / (of.wide * 1.1);
      const light = Math.min(
        1,
        Math.max(
          0.03,
          0.2 + 0.34 * depth ** 1.8 + 0.34 * sunward + 0.16 * faces[1] + (next() - 0.5) * 0.2
        )
      );
      leaves.heart = centre;
      face(leaves, corners, faces, SPRIG, light);
    }
  });
  return { wood: wood.done(), leaves: leaves.done(), clusters };
}

/** The tulip poplar by the fence, and where its leaves are, for its shade (land.ts). */
export function poplar(small: boolean) {
  const made = tree(7, !small, POPLAR_CROWN);
  const [x, z] = POPLAR;
  const y = ground(x, z);
  return {
    ...made,
    at: [x, y, z] as V,
    crown: made.clusters.map(([cx, cy, cz, r]): Cluster => [x + cx, cy, z + cz, r]),
  };
}
/** One of the round trees far off. */
export const farTree = () => tree(23, false, ROUND_CROWN);

/** A tuft of long grass: blades from one root, each a narrow strip that bends over. */
export function tuft(): BufferGeometry {
  const next = dice(5);
  const made = new Pieces();
  for (let b = 0; b < 10; b++) {
    const a = next() * 6.2832;
    const out: V = [Math.cos(a), 0, Math.sin(a)];
    const side: V = [-out[2], 0, out[0]];
    const root = plus([0, 0, 0], out, next() * 0.1);
    const [high, lean, wide] = [0.55 + next() * 0.5, 0.1 + next() * 0.42, 0.014 + next() * 0.012];
    const light = next();
    const at = (k: number, hand: number): V =>
      plus(
        plus(plus(root, [0, high * k, 0]), out, lean * k * k),
        side,
        wide * hand * (1 - k * 0.9)
      );
    const parts = 3;
    for (let i = 0; i < parts; i++) {
      const [k0, k1] = [i / parts, (i + 1) / parts];
      made.tri(at(k0, -1), at(k0, 1), at(k1, 1), BLADE, light, undefined, [
        spot(0, k0),
        spot(1, k0),
        spot(1, k1),
      ]);
      made.tri(at(k0, -1), at(k1, 1), at(k1, -1), BLADE, light, undefined, [
        spot(0, k0),
        spot(1, k1),
        spot(0, k1),
      ]);
    }
  }
  return made.done();
}

/** Goldenrod: a few tall stems with narrow leaves, each ending in arching plumes of small yellow flowers. The
 *  shader draws the flowers on flat pieces. */
export function goldenrodPlant(): BufferGeometry {
  const next = dice(88);
  const made = new Pieces();
  for (let n = 0; n < 6; n++) {
    const a = next() * 6.2832;
    const out: V = [Math.cos(a), 0, Math.sin(a)];
    const side: V = [-out[2], 0, out[0]];
    const [high, lean] = [0.85 + next() * 0.45, 0.1 + next() * 0.3];
    const at = (k: number): V => plus(plus([0, high * k, 0], out, 0.04 + lean * k * k), side, 0);
    const parts = 4;
    for (let i = 0; i < parts; i++) {
      const [k0, k1] = [i / parts, (i + 1) / parts];
      const w = 0.011;
      made.tri(
        plus(at(k0), side, -w),
        plus(at(k0), side, w),
        plus(at(k1), side, w),
        STEM,
        0.5,
        undefined,
        [spot(0, k0), spot(1, k0), spot(1, k1)]
      );
      made.tri(
        plus(at(k0), side, -w),
        plus(at(k1), side, w),
        plus(at(k1), side, -w),
        STEM,
        0.5,
        undefined,
        [spot(0, k0), spot(1, k1), spot(0, k1)]
      );
    }
    // narrow leaves up the stem, one each way in turn
    for (let l = 0; l < 9; l++) {
      const k = 0.14 + l * 0.085;
      const turn = l * 2.4 + a;
      const d: V = unit([Math.cos(turn), 0.35, Math.sin(turn)]);
      const [e] = across(d);
      const [from, long] = [at(k), 0.17 - l * 0.008];
      const tip = plus(plus(from, d, long), [0, -0.03, 0]);
      const mid = plus(from, d, long * 0.45);
      const light = next();
      made.tri(from, plus(mid, e, 0.02), tip, LEAF, light, undefined, [
        spot(0, 0),
        spot(1, 0.5),
        spot(0.5, 1),
      ]);
      made.tri(from, tip, plus(mid, e, -0.02), LEAF, light, undefined, [
        spot(0, 0),
        spot(0.5, 1),
        spot(0, 0.5),
      ]);
    }
    // the plumes: flat sprays that arch out from the top of the stem, drooping at their ends
    const head = at(1);
    for (let p = 0; p < 4; p++) {
      const turn = a + (p - 1.5) * 1.1 + (next() - 0.5) * 0.5;
      const d: V = unit([Math.cos(turn), 0.5 - p * 0.04, Math.sin(turn)]);
      const [e] = across(d);
      const [long, wide] = [0.2 + next() * 0.1, 0.034];
      const base = plus(head, [0, -0.1 * p * 0.4, 0]);
      const mid = plus(plus(base, d, long * 0.55), [0, 0.02, 0]);
      const tip = plus(plus(base, d, long), [0, -0.09, 0]);
      const light = 0.5 + next() * 0.5;
      const rows: [V, number, number][] = [
        [base, 0.4, 0],
        [mid, 1, 0.55],
        [tip, 0.5, 1],
      ];
      for (let i = 0; i < 2; i++) {
        const [[p0, w0, v0], [p1, w1, v1]] = [rows[i], rows[i + 1]];
        const [a0, b0, a1, b1] = [
          plus(p0, e, -wide * w0),
          plus(p0, e, wide * w0),
          plus(p1, e, -wide * w1),
          plus(p1, e, wide * w1),
        ];
        made.tri(a0, b0, b1, PLUME, light, undefined, [spot(0, v0), spot(1, v0), spot(1, v1)]);
        made.tri(a0, b1, a1, PLUME, light, undefined, [spot(0, v0), spot(1, v1), spot(0, v1)]);
      }
    }
  }
  return made.done();
}
