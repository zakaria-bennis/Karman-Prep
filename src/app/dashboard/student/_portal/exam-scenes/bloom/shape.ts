// The lotus itself, as points in space for any moment between bud and full flower. The same function draws it live
// and hands it to Blender (scripts/dev/exam-scenes/bloom.py), which works out how light really falls into it.
// One unit is the length of an outer petal; the stem stands on the y axis.

/** Steps across and along one petal. */
export const ACROSS = 12;
export const ALONG = 26;
const RINGS = 5;
const SIDES = 3;
export const STAMENS = 132;
const POD = { round: 28, up: 12 } as const;
const STEM = { round: 10, up: 12 } as const;

/** The light atlas: every petal has a cell for its light, the small parts share strips under them. */
export const ATLAS = { w: 384, h: 640, cell: [48, 96], inset: 2 } as const;

/** What a point belongs to: 0 petal, 1 stamen, 2 pod, 3 stem. */
export type Part = 0 | 1 | 2 | 3;

interface Petal {
  layer: number;
  turn: number;
  long: number;
  wide: number;
  lean: number;
  late: number;
  twist: number;
  bend: number;
  curl: number;
  seed: number;
}

/** Numbers that look like chance and are the same every time. */
const chance = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const mix = (a: number, b: number, x: number) => a + (b - a) * x;
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

// from the outside in: how many, how long, how wide, how far they lie back when open, where the first stands (90 is
// toward us, and the innermost leave a gap there, so the heart shows), and when they open
const LAYERS = [
  { count: 4, long: 0.8, wide: 0.23, lean: 97, turn: 35, from: 0.02, to: 0.62, base: 0.1 },
  { count: 6, long: 1.0, wide: 0.29, lean: 90, turn: 62, from: 0.1, to: 0.8, base: 0.1 },
  { count: 6, long: 1.02, wide: 0.29, lean: 76, turn: 92, from: 0.2, to: 0.92, base: 0.095 },
  { count: 6, long: 0.95, wide: 0.27, lean: 61, turn: 60, from: 0.3, to: 1.02, base: 0.09 },
  { count: 3, long: 0.8, wide: 0.22, lean: 48, turn: 30, from: 0.42, to: 1.08, base: 0.085 },
] as const;

export const PETALS: readonly Petal[] = (() => {
  const next = chance(4711);
  const some = (by: number) => (next() - 0.5) * 2 * by;
  return LAYERS.flatMap(({ count, long, wide, lean, turn }, layer) =>
    Array.from({ length: count }, (_, i) => ({
      layer,
      turn: (i / count) * Math.PI * 2 + (turn * Math.PI) / 180 + some(0.16),
      long: long * (1 + some(0.07)),
      wide: wide * (1 + some(0.1)),
      lean: lean + some(8),
      late: some(0.06),
      twist: some(0.16),
      bend: some(0.1),
      curl: some(1),
      seed: next() * 100,
    }))
  );
})();

export const POINTS =
  PETALS.length * (ACROSS + 1) * (ALONG + 1) +
  STAMENS * (RINGS + 1) * SIDES +
  (POD.round + 1) * (POD.up + 1) +
  (STEM.round + 1) * (STEM.up + 1);

/** Everything that never changes: where a point lies on its own part, and in the light atlas. */
export interface Still {
  /** Across (-1 to 1) and along (0 to 1) its part, which part, and which of its kind. */
  local: Float32Array;
  atlas: Float32Array;
  faces: Uint32Array;
}

export function stillParts(): Still {
  const local = new Float32Array(POINTS * 4);
  const atlas = new Float32Array(POINTS * 2);
  const faces: number[] = [];
  const { w, h, cell, inset } = ATLAS;
  let n = 0;
  const sheet = (
    across: number,
    along: number,
    kind: readonly [Part, number],
    box: readonly [number, number, number, number],
    ring = false
  ) => {
    const row = across + (ring ? 0 : 1);
    for (let j = 0; j <= along; j++)
      for (let i = 0; i < row; i++) {
        const at = n + j * row + i;
        local.set([(i / across) * 2 - 1, j / along, ...kind], at * 4);
        const x = ring ? 0.5 : i / across;
        atlas.set([(box[0] + x * box[2]) / w, (box[1] + (j / along) * box[3]) / h], at * 2);
        if (j < along && i < across) {
          const right = ring ? n + j * row + ((i + 1) % across) : at + 1;
          faces.push(at, right, right + row, at, right + row, at + row);
        }
      }
    n += row * (along + 1);
  };
  const columns = w / cell[0];
  PETALS.forEach((_, i) =>
    sheet(
      ACROSS,
      ALONG,
      [0, i],
      [
        (i % columns) * cell[0] + inset,
        Math.floor(i / columns) * cell[1] + inset,
        cell[0] - 2 * inset,
        cell[1] - 2 * inset,
      ]
    )
  );
  const foot = 4 * cell[1];
  // the stamens go round the pod in the atlas as they do in the flower, so neighbors have like light
  for (let i = 0; i < STAMENS; i++)
    sheet(SIDES, RINGS, [1, i], [(i * w) / STAMENS, foot + 2, w / STAMENS, 20], true);
  sheet(POD.round, POD.up, [2, 0], [2, foot + 28, 188, 60]);
  sheet(STEM.round, STEM.up, [3, 0], [196, foot + 28, 184, 60]);
  return { local, atlas, faces: new Uint32Array(faces) };
}

/** How far a layer has opened: 0 a bud, 1 fully open. */
const openness = (layer: number, near: number) =>
  smooth(LAYERS[layer].from, LAYERS[layer].to, near);

const wave = (x: number, seed: number) =>
  Math.sin(x * 5.3 + seed) * 0.5 +
  Math.sin(x * 11.9 + seed * 2.3) * 0.3 +
  Math.sin(x * 23.1 + seed * 4.1) * 0.2;

const RAD = Math.PI / 180;

/** The unevenness of each petal, which never changes: its ragged outline, its waving rims and its soft dents. */
const uneven = PETALS.map((p) => {
  const ragged = new Float32Array(ALONG + 1);
  const rims = new Float32Array((ACROSS + 1) * (ALONG + 1));
  const dents = new Float32Array((ACROSS + 1) * (ALONG + 1));
  for (let j = 0; j <= ALONG; j++) {
    const v = j / ALONG;
    ragged[j] = 1 + 0.022 * wave(v * 3, p.seed) * v;
    for (let i = 0; i <= ACROSS; i++) {
      const u = (i / ACROSS) * 2 - 1;
      const at = j * (ACROSS + 1) + i;
      rims[at] = 0.018 * wave(v * 2.2 + (u > 0 ? 3 : 0), p.seed);
      dents[at] = 0.006 * wave(v * 1.6 + u * 0.9, p.seed + 9);
    }
  }
  return { ragged, rims, dents };
});
/** By the step across: how much of the rim's own shape it has, and of the keel's. */
const RIM = Array.from({ length: ACROSS + 1 }, (_, i) =>
  Math.pow(Math.abs((i / ACROSS) * 2 - 1), 5)
);
const KEEL = Array.from({ length: ACROSS + 1 }, (_, i) =>
  Math.exp(-(((i / ACROSS) * 2 - 1) ** 2) * 40)
);

/** Writes one petal's points. `sway` moves it a hair, as air does. */
function petal(out: Float32Array, start: number, which: number, near: number, sway: number) {
  const p = PETALS[which];
  const { ragged, rims, dents } = uneven[which];
  const { base } = LAYERS[p.layer];
  const open = openness(p.layer, near + p.late * Math.min(1, 4 * near * (1.1 - near)));
  const cos = Math.cos(p.turn);
  const sin = Math.sin(p.turn);
  let r = base;
  let y = 0.02 * p.layer;
  let side = 0;
  const step = p.long / ALONG;
  for (let j = 0; j <= ALONG; j++) {
    const v = j / ALONG;
    // the angle of the middle rib from upright: round a bud, then laid back with its tip coming up again
    const shut = v < 0.34 ? 58 * (1 - v / 0.34) : -37 * Math.pow((v - 0.34) / 0.66, 0.85);
    const laid = p.lean + 24 - 52 * v + 14 * p.curl * v * v - 26 * Math.pow(v, 9);
    // the tips let go first
    const o = Math.min(1, open * (0.86 + 0.3 * v * (1 - open)));
    const angle = mix(shut, laid, o) * RAD + sway * (0.3 + v);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const f = (Math.pow(v, 0.72) * Math.pow(1 - v, 0.56)) / 0.424;
    const half = p.wide * (f * ragged[j] + 0.3 * Math.pow(1 - v, 5)) + 0.0015;
    // how it is cupped: shut, it lies round the bud; open, it is a shallow boat
    const round = 1 / Math.max(0.075, (r + 0.012 * (4 - p.layer)) / Math.max(0.5, ca));
    const boat = 1 / mix(0.2, 0.42, Math.min(1, v * 1.7)) + 0.9 * Math.pow(v, 6);
    const bow = mix(round, boat, Math.min(1, o * 1.15));
    const layerOut = 0.011 * (4 - p.layer) * (1 - o);
    const t = p.twist * v * o;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const keel = 0.007 * (1 - v) * v * 4;
    for (let i = 0; i <= ACROSS; i++) {
      const at = j * (ACROSS + 1) + i;
      const s = ((i / ACROSS) * 2 - 1) * half;
      const a = Math.max(-2.2, Math.min(2.2, s * bow));
      let across = Math.sin(a) / bow;
      let inward = (1 - Math.cos(a)) / bow;
      // rims: a slow wave, and a lip turned out a little, each its own way
      inward += RIM[i] * (rims[at] - 0.02 * o * v) * (0.35 + o) + dents[at] * o;
      // a shallow keel along the middle
      inward -= keel * KEEL[i] + layerOut;
      across += side;
      const ac = across * ct - inward * st;
      const inn = across * st + inward * ct;
      // inward is at right angles to the rib, toward the axis
      const rr = r - inn * ca;
      const yy = y + inn * sa;
      const to = (start + at) * 3;
      out[to] = rr * cos - ac * sin;
      out[to + 1] = yy;
      out[to + 2] = rr * sin + ac * cos;
    }
    r += sa * step;
    y += ca * step;
    side += p.bend * step * v * o * 2;
  }
}

const stamens = (() => {
  const next = chance(99);
  return Array.from({ length: STAMENS }, (_, i) => ({
    turn: (i / STAMENS) * Math.PI * 2 + (next() - 0.5) * 0.12,
    long: 0.2 + next() * 0.075,
    lean: 22 + next() * 48,
    from: 0.098 + next() * 0.018,
    bend: (next() - 0.35) * 60,
    seed: next() * 6.28,
  }));
})();
/** How thick a stamen is along its length: thread, anther, and the pale tip lotus stamens have. */
const THICK = [0.0032, 0.0034, 0.004, 0.0092, 0.0085, 0.002];
const PLACE = [0, 0.3, 0.52, 0.6, 0.86, 1];

/** Writes all the points of the flower. `t` is in seconds; it only trembles. */
export function flower(out: Float32Array, near: number, t: number) {
  let n = 0;
  for (let i = 0; i < PETALS.length; i++) {
    const p = PETALS[i];
    const loose = 0.35 + openness(p.layer, near);
    const sway =
      loose * (0.011 * Math.sin(t * 0.61 + p.seed) + 0.006 * Math.sin(t * 1.27 + p.seed * 3.1));
    petal(out, n, i, near, sway);
    n += (ACROSS + 1) * (ALONG + 1);
  }
  const free = smooth(0.35, 1, near);
  for (const s of stamens) {
    const cos = Math.cos(s.turn);
    const sin = Math.sin(s.turn);
    const lean = mix(4, s.lean, free) + 1.6 * Math.sin(t * 0.9 + s.seed);
    let r = s.from;
    let y = 0.03;
    let before = 0;
    for (let j = 0; j <= RINGS; j++) {
      const v = PLACE[j];
      const angle = (lean + mix(-8, s.bend, free) * v) * RAD;
      const step = (v - before) * s.long;
      before = v;
      r += Math.sin(angle) * step;
      y += Math.cos(angle) * step;
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2;
        const out1 = Math.cos(a) * THICK[j];
        const side = Math.sin(a) * THICK[j];
        const rr = r + out1 * Math.cos(angle);
        out[n * 3] = rr * cos - side * sin;
        out[n * 3 + 1] = y - out1 * Math.sin(angle);
        out[n * 3 + 2] = rr * sin + side * cos;
        n++;
      }
    }
  }
  // the seed pod: a cone standing on its point, with a flat, faintly domed top
  for (let j = 0; j <= POD.up; j++) {
    const v = j / POD.up;
    const wall = Math.min(1, v / 0.55);
    const top = Math.max(0, (v - 0.55) / 0.45);
    const r =
      top > 0
        ? 0.108 * (1 - top)
        : mix(0.05, 0.108, Math.pow(wall, 0.7)) - 0.004 * Math.pow(wall, 20);
    const y = 0.02 + 0.125 * wall + (top > 0 ? 0.012 * Math.sin(Math.min(1, top * 2) * 1.57) : 0);
    for (let i = 0; i <= POD.round; i++) {
      const a = (i / POD.round) * Math.PI * 2;
      out.set([Math.cos(a) * r, y, Math.sin(a) * r], n * 3);
      n++;
    }
  }
  for (let j = 0; j <= STEM.up; j++) {
    const v = j / STEM.up;
    const r = 0.034 + 0.075 * Math.pow(v, 14);
    const y = mix(-1.6, 0.035, v);
    const lean = 0.1 * Math.pow(1 - v, 2);
    for (let i = 0; i <= STEM.round; i++) {
      const a = (i / STEM.round) * Math.PI * 2;
      out.set([Math.cos(a) * r + lean, y, Math.sin(a) * r], n * 3);
      n++;
    }
  }
}

/** The direction each point faces, from the faces round it. */
export function facing(out: Float32Array, points: Float32Array, faces: Uint32Array) {
  out.fill(0);
  for (let f = 0; f < faces.length; f += 3) {
    const a = faces[f] * 3;
    const b = faces[f + 1] * 3;
    const c = faces[f + 2] * 3;
    const ux = points[b] - points[a];
    const uy = points[b + 1] - points[a + 1];
    const uz = points[b + 2] - points[a + 2];
    const vx = points[c] - points[a];
    const vy = points[c + 1] - points[a + 1];
    const vz = points[c + 2] - points[a + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    out[a] += x;
    out[a + 1] += y;
    out[a + 2] += z;
    out[b] += x;
    out[b + 1] += y;
    out[b + 2] += z;
    out[c] += x;
    out[c + 1] += y;
    out[c + 2] += z;
  }
}
