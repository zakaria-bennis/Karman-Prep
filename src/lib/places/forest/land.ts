// The forest's hills as numbers: a square of land that repeats for ever both ways, and the camera's way over
// it. Plain arithmetic. `x` and `y` are metres on the square, east and north; heights are metres.

/** The square's side, and how many heights it keeps along each (scripts/dev/forest-land.py). */
export const SIDE = 3200;
export const GRID = 512;
const STEP = 0.05;

/** The camera travels 1 east for every 2 north, so it crosses five squares before it meets its own path. */
export const AHEAD = [1 / Math.sqrt(5), 2 / Math.sqrt(5)] as const;
export const RIGHT = [AHEAD[1], -AHEAD[0]] as const;
/** The whole way round, in metres. */
export const ROUND = SIDE * Math.sqrt(5);

/** The direction on the square of something `degrees` right of the way ahead. */
export function toward(degrees: number): [number, number] {
  const s = Math.sin((degrees * Math.PI) / 180);
  const c = Math.cos((degrees * Math.PI) / 180);
  return [RIGHT[0] * s + AHEAD[0] * c, RIGHT[1] * s + AHEAD[1] * c];
}

export const wrap = (v: number, size: number) => ((v % size) + size) % size;

/** Unpacks the heights: each was kept as its step from the three places before it, low bytes first. */
export function readHeights(bytes: Uint8Array): Float32Array<ArrayBuffer> {
  const count = GRID * GRID;
  if (bytes.length !== count * 2) throw new Error("forest: the heights file is the wrong size");
  const n = new Int32Array(count);
  const out = new Float32Array(count);
  for (let j = 0, i = 0; j < GRID; j++)
    for (let c = 0; c < GRID; c++, i++) {
      const step = ((bytes[i] | (bytes[count + i] << 8)) << 16) >> 16;
      n[i] =
        step + (c ? n[i - 1] : 0) + (j ? n[i - GRID] : 0) - (c && j ? n[i - GRID - 1] : 0);
      out[i] = STEP * n[i];
    }
  return out;
}

/** The ground's height anywhere, off the edge of the square too. */
export function groundAt(h: Float32Array, x: number, y: number): number {
  const u = wrap((x / SIDE) * GRID, GRID);
  const v = wrap((y / SIDE) * GRID, GRID);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const f = u - i;
  const g = v - j;
  const i1 = (i + 1) % GRID;
  const a = (j % GRID) * GRID;
  const b = ((j + 1) % GRID) * GRID;
  const i0 = i % GRID;
  return (h[a + i0] * (1 - f) + h[a + i1] * f) * (1 - g) + (h[b + i0] * (1 - f) + h[b + i1] * f) * g;
}

const STOPS = 512;

/** How high to fly at each of STOPS places along the way round: clear of the land, never in a hurry. */
export function flightPath(h: Float32Array): Float32Array {
  const gap = ROUND / STOPS;
  const top = new Float32Array(STOPS);
  for (let k = 0; k < STOPS; k++)
    for (let side = -120; side <= 120; side += 30) {
      const x = AHEAD[0] * k * gap + RIGHT[0] * side;
      const y = AHEAD[1] * k * gap + RIGHT[1] * side;
      top[k] = Math.max(top[k], groundAt(h, x, y));
    }
  const clear = new Float32Array(STOPS);
  for (let k = 0; k < STOPS; k++)
    for (let d = -10; d <= 24; d++) clear[k] = Math.max(clear[k], top[(k + d + STOPS) % STOPS]);
  let path = clear.map((z) => Math.max(z + 72, 235));
  for (let times = 0; times < 3; times++) {
    const from = path;
    path = from.map((_, k) => {
      let sum = 0;
      for (let d = -14; d <= 14; d++) sum += from[(k + d + STOPS) % STOPS];
      return sum / 29;
    });
  }
  return path;
}

/** The height of the flight `along` metres into the way round. */
export function flightAt(path: Float32Array, along: number): number {
  const u = wrap(along / ROUND, 1) * STOPS;
  const k = Math.floor(u);
  const f = u - k;
  const p = (d: number) => path[(k + d + STOPS) % STOPS];
  // a smooth curve through the stops: no change of slope to feel
  const [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
  return (
    b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  );
}

/** Soft noise in four layers of grey (red, green, blue, and a second red) that repeats without a seam. */
export function noisePicture(size: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size * 4);
  const [first, layers] = [
    [4, 8, 24, 5],
    [6, 6, 3, 5],
  ];
  for (let band = 0; band < 4; band++) {
    const sum = new Float32Array(size * size);
    for (let k = 0; k < layers[band]; k++) {
      const cells = first[band] * 2 ** k;
      if (cells > size / 2) break;
      const next = random(1 + band * 97 + k * 13);
      const r = Float32Array.from({ length: cells * cells }, next);
      const at = new Int32Array(size);
      const part = new Float32Array(size);
      for (let i = 0; i < size; i++) {
        const u = (i / size) * cells;
        at[i] = Math.floor(u);
        const f = u - at[i];
        part[i] = f * f * f * (f * (f * 6 - 15) + 10);
      }
      for (let j = 0, o = 0; j < size; j++) {
        const a = at[j] * cells;
        const b = ((at[j] + 1) % cells) * cells;
        for (let i = 0; i < size; i++, o++) {
          const c = at[i];
          const d = (c + 1) % cells;
          const f = part[i];
          const top = r[a + c] * (1 - f) + r[a + d] * f;
          const low = r[b + c] * (1 - f) + r[b + d] * f;
          sum[o] += (top + (low - top) * part[j]) * 0.5 ** k;
        }
      }
    }
    let least = Infinity;
    let most = -Infinity;
    for (const v of sum) {
      least = Math.min(least, v);
      most = Math.max(most, v);
    }
    for (let o = 0; o < sum.length; o++)
      out[o * 4 + band] = ((sum[o] - least) / (most - least)) * 255;
  }
  return out;
}

/** The same numbers every time, 0 to 1. */
export function random(seed: number): () => number {
  let s = (seed * 48271 + 11) % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
