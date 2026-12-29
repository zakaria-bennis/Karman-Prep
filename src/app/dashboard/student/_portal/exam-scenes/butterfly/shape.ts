// The butterfly as points in space, for any moment from the first small, wet, folded wings to the open ones. One
// unit is the length of a fore wing; the wings are hinged at (0, 0, 0), the head is up, the back faces us (+z).

/** Steps across one wing's picture, each way. */
export const GRID = 14;
/** What part of the wing's plane each wing's picture holds (scripts/dev/exam-scenes/butterfly-wings.py). */
const BOX = { fore: [-0.02, -0.22, 1.06], hind: [-0.02, -0.8, 0.9] } as const;
const ROUND = 14;
const LENGTH = 34;
const HAIRS = 900;
const FEELER = 9;

/** What a point belongs to: 0 wing, 1 body, 2 fur, 3 feeler. */
export const POINTS =
  4 * (GRID + 1) ** 2 + (ROUND + 1) * (LENGTH + 1) + HAIRS * 3 + 2 * (FEELER + 1) * 3;

export interface Mood {
  /** How far the wings have filled: 0 small and folded, 1 full. */
  filled: number;
  /** The angle between a wing and flat open, in radians: 0 open, half a turn's quarter shut over its back. */
  fold: number;
  /** The same a moment ago: the rims follow later. */
  foldBefore: number;
  t: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const chance = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

/** How thick the body is at each height: head, neck, chest, waist, abdomen. */
const BODY = [
  [0.158, 0.0],
  [0.15, 0.02],
  [0.128, 0.034],
  [0.102, 0.03],
  [0.09, 0.026],
  [0.07, 0.044],
  [0.03, 0.058],
  [-0.03, 0.058],
  [-0.075, 0.04],
  [-0.098, 0.028],
  [-0.13, 0.036],
  [-0.2, 0.043],
  [-0.29, 0.038],
  [-0.37, 0.026],
  [-0.415, 0.012],
  [-0.425, 0.0],
] as const;
const thick = (y: number) => {
  for (let i = 1; i < BODY.length; i++)
    if (y >= BODY[i][0]) {
      const k = (y - BODY[i][0]) / (BODY[i - 1][0] - BODY[i][0]);
      const s = k * k * (3 - 2 * k);
      return 1.18 * mix(BODY[i][1], BODY[i - 1][1], s);
    }
  return 0;
};
const DEEP = -0.035;

export function stillParts() {
  /** Picture place (u, v), part, and one number of its own. */
  const local = new Float32Array(POINTS * 4);
  const faces: number[] = [];
  let n = 0;
  for (let w = 0; w < 4; w++) {
    for (let j = 0; j <= GRID; j++)
      for (let i = 0; i <= GRID; i++)
        local.set([i / GRID, j / GRID, 0, w], (n + j * (GRID + 1) + i) * 4);
    for (let j = 0; j < GRID; j++)
      for (let i = 0; i < GRID; i++) {
        const a = n + j * (GRID + 1) + i;
        const q = [a, a + 1, a + GRID + 2, a, a + GRID + 2, a + GRID + 1];
        // the left wings are the right ones mirrored, so their faces turn the other way
        faces.push(...(w % 2 ? [q[0], q[2], q[1], q[3], q[5], q[4]] : q));
      }
    n += (GRID + 1) ** 2;
  }
  for (let j = 0; j <= LENGTH; j++)
    for (let i = 0; i <= ROUND; i++)
      local.set([i / ROUND, j / LENGTH, 1, 0], (n + j * (ROUND + 1) + i) * 4);
  for (let j = 0; j < LENGTH; j++)
    for (let i = 0; i < ROUND; i++) {
      const a = n + j * (ROUND + 1) + i;
      faces.push(a, a + ROUND + 1, a + 1, a + 1, a + ROUND + 1, a + ROUND + 2);
    }
  n += (ROUND + 1) * (LENGTH + 1);
  for (let h = 0; h < HAIRS; h++) {
    for (let k = 0; k < 3; k++)
      local.set([k === 2 ? 1 : 0, hairs[h].y, 2, hairs[h].tone], (n + k) * 4);
    faces.push(n, n + 1, n + 2);
    n += 3;
  }
  for (let f = 0; f < 2; f++) {
    for (let j = 0; j <= FEELER; j++)
      for (let k = 0; k < 3; k++) {
        const a = n + j * 3 + k;
        local.set([k / 3, j / FEELER, 3, f], a * 4);
        if (j < FEELER) {
          const b = n + j * 3 + ((k + 1) % 3);
          faces.push(a, b, b + 3, a, b + 3, a + 3);
        }
      }
    n += (FEELER + 1) * 3;
  }
  return { local, faces: new Uint32Array(faces) };
}

/** Fur: thick on the chest and the head, thin and short on the abdomen; it lies back toward the tail. */
const hairs = (() => {
  const next = chance(77);
  return Array.from({ length: HAIRS }, (_, i) => {
    const chest = i < HAIRS * 0.7;
    const y = chest ? mix(-0.085, 0.145, next()) : mix(-0.4, -0.09, next());
    const a = next() * Math.PI * 2;
    const r = thick(y) * 0.95;
    const long = (chest ? 0.018 + 0.024 * next() : 0.007 + 0.009 * next()) * (y > 0.09 ? 0.6 : 1);
    const lean = 0.5 + next() * 0.9;
    const twist = (next() - 0.5) * 0.7;
    const from = [Math.cos(a) * r, y, Math.sin(a) * r + DEEP];
    const to = [
      from[0] + Math.cos(a + twist) * long,
      y - long * lean,
      from[2] + Math.sin(a + twist) * long,
    ];
    return { y, a, from, to, tone: next(), wide: chest ? 0.0034 : 0.0026 };
  });
})();

/** Writes the points for this mood; or only those of the wings, which come first. */
export function butterfly(
  out: Float32Array,
  { filled, fold, foldBefore, t }: Mood,
  wingsOnly = false
) {
  let n = 0;
  const wet = 1 - filled;
  const put = (x: number, y: number, z: number) => {
    out[n * 3] = x;
    out[n * 3 + 1] = y;
    out[n * 3 + 2] = z;
    n++;
  };
  for (let w = 0; w < 4; w++) {
    const fore = w < 2;
    const side = w % 2 ? -1 : 1;
    const [bx, by, size] = fore ? BOX.fore : BOX.hind;
    // drawn back while soft, spread when full; the fore wings lie over the hind ones
    const back = fore ? mix(-1.02, -0.1, filled ** 1.5) : mix(-0.42, 0.06, filled ** 1.5);
    const c = Math.cos(back);
    const s = Math.sin(back);
    const long = mix(0.5, 1, filled);
    const wide = mix(0.42, 1, filled);
    const lift = fore ? 0.006 : -0.006;
    for (let j = 0; j <= GRID; j++)
      for (let i = 0; i <= GRID; i++) {
        const px = bx + (i / GRID) * size;
        const py = by + (j / GRID) * size;
        const far = Math.hypot(px, py);
        const away = Math.atan2(py, px);
        // soft wings are gathered in folds that run out from the root
        const x1 = px * long;
        const y1 = py * wide;
        const x = x1 * c - y1 * s;
        const y = x1 * s + y1 * c;
        const pleat =
          wet * wet * 0.055 * far * Math.sin(away * 17 + far * 5 + w) +
          wet * 0.03 * Math.sin(far * 9 + away * 4 + w * 2);
        // full wings are a shallow vault, and give a little to the air
        const vault =
          filled *
          far *
          (0.1 * (0.55 - far) + 0.014 * Math.sin(away * 9 + 1) + 0.03 * Math.sin(away * 2.6 + 0.6));
        const angle = mix(fold, foldBefore, Math.min(1, far)) + (fore ? 0 : -0.05);
        const off = pleat + vault + lift + 0.004 * Math.sin(t * 1.9 + far * 4) * far;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        const hinge = 0.022;
        put(
          side * (hinge + x * ca - off * sa),
          y + (fore ? 0.03 : -0.02),
          x * sa + off * ca + 0.005
        );
      }
  }
  if (wingsOnly) return;
  const breath = 1 + 0.025 * Math.sin(t * 1.4);
  for (let j = 0; j <= LENGTH; j++) {
    const y = mix(0.158, -0.425, j / LENGTH);
    const r = thick(y) * (y < -0.09 ? breath * (1 + 0.35 * wet) : 1);
    const ring = y < -0.1 ? 1 + 0.03 * Math.sin((y + 0.1) * 160) : 1;
    // the abdomen hangs in a slight curve
    const bend = DEEP + (y < -0.09 ? 0.25 * (y + 0.09) ** 2 : 0);
    for (let i = 0; i <= ROUND; i++) {
      const a = (i / ROUND) * Math.PI * 2;
      put(Math.cos(a) * r * ring, y, Math.sin(a) * r * ring + bend);
    }
  }
  for (const h of hairs) {
    const sx = -Math.sin(h.a) * h.wide;
    const sz = Math.cos(h.a) * h.wide;
    const [x, y, z] = h.from;
    put(x - sx, y, z - sz);
    put(x + sx, y, z + sz);
    put(h.to[0], h.to[1] + 0.003 * Math.sin(t * 2 + h.a * 3), h.to[2]);
  }
  for (let f = 0; f < 2; f++) {
    const side = f ? -1 : 1;
    const stir = 0.05 * Math.sin(t * 0.8 + f * 2) + 0.03 * Math.sin(t * 1.9 + f);
    for (let j = 0; j <= FEELER; j++) {
      const v = j / FEELER;
      const x = side * (0.014 + 0.2 * v + (0.07 + stir) * v * v);
      const y = 0.145 + 0.33 * v - 0.05 * v * v;
      const r = 0.0042 + 0.0075 * Math.max(0, (v - 0.82) / 0.18) ** 0.6 * (v < 1 ? 1 : 0.4);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        put(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, 0.02 + 0.06 * v + Math.sin(a) * r);
      }
    }
  }
}
