// The mountains and the flight as numbers: plain arithmetic, no graphics card. x and y are across the ground,
// z is up, all in kilometres; the clouds' tops lie around z = 0. The land is one square that repeats without a
// seam (scripts/dev/clouds-bake.py), and the flight crosses it on a slant, so it is 71 km before the same
// summit comes again, and the way ahead never ends or jumps.

/** The square, in kilometres, and how many heights it has each way. */
export const TILE = 32;
export const GRID = 2048;
export const FLOOR = -0.36;
const STEP = 0.002;

/** One way through the square and back to where it began. */
const LOOP = TILE * Math.sqrt(5);
export const WAY = [1 / Math.sqrt(5), 2 / Math.sqrt(5)] as const;
/** Kilometres a second: slow enough to sit behind an exam, and 75 minutes around. */
const SPEED = 0.016;

/** What is left of `a` after whole turns of `n`, never below zero. */
export const wrap = (a: number, n: number) => ((a % n) + n) % n;

/** Unpacks the heights: each was kept as its step from the three places before it, low bytes first. */
export function gridHeights(bytes: Uint8Array): Float32Array {
  const count = GRID * GRID;
  if (bytes.length !== count * 2) throw new Error("clouds: the heights file is the wrong size");
  const n = new Int32Array(count);
  const out = new Float32Array(count);
  for (let j = 0, i = 0; j < GRID; j++)
    for (let c = 0; c < GRID; c++, i++) {
      const step = ((bytes[i] | (bytes[count + i] << 8)) << 16) >> 16;
      const left = c ? n[i - 1] : 0;
      const above = j ? n[i - GRID] : 0;
      n[i] = step + left + above - (c && j ? n[i - GRID - 1] : 0);
      out[i] = FLOOR + STEP * n[i];
    }
  return out;
}

/** The way each place faces, as a picture `size` across: its lean in x and in y. */
export function facing(heights: Float32Array, size: number): Uint8Array {
  const by = GRID / size;
  const wide = (2 * by * TILE) / GRID;
  const at = (i: number, j: number) => heights[(j & (GRID - 1)) * GRID + (i & (GRID - 1))];
  const out = new Uint8Array(size * size * 2).fill(128);
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 2) {
      const x = i * by;
      const y = j * by;
      if (at(x, y) <= FLOOR) continue;
      const gx = (at(x + by, y) - at(x - by, y)) / wide;
      const gy = (at(x, y + by) - at(x, y - by)) / wide;
      const n = 127 / Math.sqrt(1 + gx * gx + gy * gy);
      out[k] = 128 - gx * n;
      out[k + 1] = 128 - gy * n;
    }
  return out;
}

/** How much land stands near each place, soft, 0 to 1: the clouds pile up against it and flow around it. */
export function nearness(heights: Float32Array, size: number): Uint8Array {
  const by = GRID / size;
  let a = new Float32Array(size * size);
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++)
      a[Math.floor(j / by) * size + Math.floor(i / by)] +=
        Math.min(1, Math.max(0, (heights[j * GRID + i] + 0.3) / 0.45)) / (by * by);
  for (let pass = 0; pass < 16; pass++) {
    const b = new Float32Array(size * size);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const l = (i + size - 1) % size;
        const r = (i + 1) % size;
        const u = ((j + size - 1) % size) * size;
        const d = ((j + 1) % size) * size;
        const m = j * size;
        b[m + i] = (a[m + l] + a[m + r] + a[u + i] + a[d + i] + a[m + i] * 2) / 6;
      }
    a = b;
  }
  return Uint8Array.from(a, (v) => Math.min(255, v * 255));
}

export interface Piece {
  /** The corner of the square kilometres it covers. */
  x: number;
  y: number;
  position: Float32Array;
  index: Uint16Array;
}

/** Places along the side of one piece of land, in heights. */
export const PIECE = 128;

/** One piece of the land, `by` heights apart, only where it comes near the clouds' tops. Its edges hang down
 *  a little, so that a coarse piece beside a fine one shows no gap. */
export function piece(heights: Float32Array, px: number, py: number, by: number): Piece | null {
  const cell = TILE / GRID;
  const n = PIECE / by + 1;
  const known = new Map<number, number>();
  const position: number[] = [];
  const index: number[] = [];
  const height = (i: number, j: number) =>
    heights[((py * PIECE + j * by) & (GRID - 1)) * GRID + ((px * PIECE + i * by) & (GRID - 1))];
  const vertex = (i: number, j: number, low: number) => {
    const key = (j * n + i) * 2 + low;
    let v = known.get(key);
    if (v === undefined) {
      v = position.length / 3;
      known.set(key, v);
      position.push(i * by * cell, j * by * cell, height(i, j) - low * 0.02 * by);
    }
    return v;
  };
  const hang = (i: number, j: number, k: number, l: number) => {
    const a = vertex(i, j, 0);
    const b = vertex(k, l, 0);
    const c = vertex(i, j, 1);
    const d = vertex(k, l, 1);
    index.push(a, c, b, b, c, d);
  };
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const top = Math.max(height(i, j), height(i + 1, j), height(i, j + 1), height(i + 1, j + 1));
      if (top < FLOOR + 0.03) continue;
      const a = vertex(i, j, 0);
      const b = vertex(i + 1, j, 0);
      const c = vertex(i, j + 1, 0);
      const d = vertex(i + 1, j + 1, 0);
      index.push(a, b, d, a, d, c);
      if (i === 0) hang(i, j, i, j + 1);
      if (i === n - 2) hang(i + 1, j, i + 1, j + 1);
      if (j === 0) hang(i, j, i + 1, j);
      if (j === n - 2) hang(i, j + 1, i + 1, j + 1);
    }
  if (!index.length) return null;
  return {
    x: px * PIECE * cell,
    y: py * PIECE * cell,
    position: Float32Array.from(position),
    index: Uint16Array.from(index),
  };
}

/** Where the camera is at `time`, what it looks at, and how far it banks. It weaves a little, rises and sinks
 *  a little, and leans with the pointer. `tall` is a phone held upright. */
export function flight(time: number, lean: [number, number], tall: boolean) {
  const s = wrap(time * SPEED, LOOP);
  const turn = (s / LOOP) * Math.PI * 2;
  const side = 0.3 * Math.sin(turn * 5);
  const swing = (0.3 * 5 * Math.PI * 2 * Math.cos(turn * 5)) / LOOP;
  const [wx, wy] = WAY;
  const eye = [
    wrap(wx * s + wy * side, TILE),
    wrap(wy * s - wx * side, TILE),
    0.68 + 0.03 * Math.sin(turn * 11) - lean[1] * 0.012,
  ] as const;
  const aside = swing * 0.7 + lean[0] * 0.03;
  const tilt = (tall ? -0.035 : -0.045) - lean[1] * 0.014;
  return {
    eye,
    ahead: [wx + wy * aside, wy - wx * aside, tilt] as const,
    roll: 0.012 * Math.sin(turn * 5),
  };
}
