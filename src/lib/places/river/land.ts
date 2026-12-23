// The gorge as numbers: which way the river winds, where its rock is, and the way through it. Plain
// arithmetic. x is across, s is along the river, z is up; one unit is about ten metres. The river repeats
// every PERIOD, exactly, so a flight along it never ends. scripts/dev/river-land.py has the same numbers.

export const PERIOD = 128;
/** Places across the gorge (left plateau, river, right plateau) and along it. */
export const COLS = 512;
export const ROWS = 1024;
/** The mesh is cut into pieces this long, so near ones can be fine and far ones plain. */
export const PIECE = 8;
/** How many shades the beds' colours are kept in, from BEDS_LOW up. */
export const BEDS = 1024;

const K = (2 * Math.PI) / PERIOD;
export const middle = (s: number) =>
  4.6 * Math.sin(K * s + 0.4) + 2.3 * Math.sin(3 * K * s + 1.9) + 0.8 * Math.sin(5 * K * s + 4);
const slope = (s: number) =>
  K * (4.6 * Math.cos(K * s + 0.4) + 6.9 * Math.cos(3 * K * s + 1.9) + 4 * Math.cos(5 * K * s + 4));

/** Units a second: a slow bird. */
const SPEED = 0.42;
const START = 8;

/** Where the camera is at `time`, what it looks at, and how it banks. */
export function look(time: number, lean: [number, number], tall: boolean) {
  const s = (START + time * SPEED) % PERIOD;
  const high = (at: number) => 3.7 + 0.7 * Math.sin(2 * K * at + 1) + 0.35 * Math.sin(5 * K * at);
  const way = (at: number) => (middle(at - 1.5) + middle(at) + middle(at + 1.5)) / 3;
  const ahead = 9;
  const z = high(s) + 0.05 * Math.sin(time * 0.37);
  return {
    s,
    eye: [way(s) + 0.05 * Math.sin(time * 0.23) + lean[0] * 0.12, z - lean[1] * 0.08] as const,
    at: [
      way(s + ahead) * 0.8 + way(s) * 0.2 + lean[0] * 0.6,
      high(s + ahead) - (tall ? 0.9 : 1.35) - lean[1] * 0.3,
    ] as const,
    ahead,
    roll: 0.1 * (slope(s + 5) - slope(s)) + 0.003 * Math.sin(time * 0.29),
  };
}

export interface Land {
  /** x, height and -s of every place, row after row; one row more than ROWS, so the end meets the start. */
  points: Float32Array;
  /** The beds' tone and warmth, bottom to top. */
  beds: Uint8Array;
}

const WIDE = COLS + 1;

/** Unpacks land.bin (scripts/dev/river-bake.py): the rays' table, then how far along each the rock begins. */
export function unpack(bytes: ArrayBuffer): Land {
  const half = COLS / 2;
  const count = half * 7 + ROWS * 6;
  const table = new Float32Array(bytes, 0, count);
  const beds = new Uint8Array(bytes, count * 4, BEDS * 2);
  const steps = new Uint8Array(bytes, count * 4 + BEDS * 2);
  const size = COLS * ROWS;
  if (steps.length !== size * 2) throw new Error("river: land.bin is the wrong size");
  const n = new Int32Array(size);
  const points = new Float32Array((ROWS + 1) * WIDE * 3);
  const [foot, lip, rim] = [0, 1, 2].map((k) => half * 7 + ROWS * 2 * k);
  for (let j = 0, i = 0; j < ROWS; j++) {
    const s = ((j + 0.5) / ROWS) * PERIOD;
    const mid = middle(s);
    const wide = Math.sqrt(1 + slope(s) ** 2);
    for (let c = 0; c < COLS; c++, i++) {
      const step = ((steps[i] | (steps[size + i] << 8)) << 16) >> 16;
      n[i] = step + (c ? n[i - 1] : 0) + (j ? n[i - COLS] : 0) - (c && j ? n[i - COLS - 1] : 0);
      const side = c < half ? 0 : 1;
      const f = (side ? c - half : half - 1 - c) * 7;
      const row = side * ROWS + j;
      const r = n[i] * 0.01;
      const u =
        table[f] * table[foot + row] +
        table[f + 1] * table[lip + row] +
        table[f + 2] +
        r * table[f + 5];
      const z = table[f + 3] * table[rim + row] + table[f + 4] + r * table[f + 6];
      points.set([mid + (side ? u : -u) * wide, z, -s], (j * WIDE + c) * 3);
    }
    points.copyWithin((j * WIDE + COLS) * 3, (j * WIDE + COLS - 1) * 3, (j * WIDE + COLS) * 3);
  }
  points.copyWithin(ROWS * WIDE * 3, 0, WIDE * 3);
  for (let c = 0; c < WIDE; c++) points[(ROWS * WIDE + c) * 3 + 2] -= PERIOD;
  return { points, beds };
}

/** One piece of the river at one fineness. `shift` moves each corner to where the next plainer mesh would
 *  have it, so a piece can melt into a plainer one before it is swapped; its fourth number is the place
 *  across the gorge. */
export interface Piece {
  points: Float32Array;
  shift: Int16Array;
}
/** `shift` is kept in this many units at most. */
export const SHIFT_MAX = 4;

/** Cuts the land into pieces, every 2^level-th place across and along. */
export function cut(land: Land, level: number): Piece[] {
  const by = 2 ** level;
  const across = COLS / by + 1;
  const along = (PIECE / PERIOD) * (ROWS / by);
  const place = (i: number, j: number) => (j * by * WIDE + Math.min(i * by, COLS)) * 3;
  const { points } = land;
  return Array.from({ length: PERIOD / PIECE }, (_, piece) => {
    const out = new Float32Array(across * (along + 1) * 3);
    const shift = new Int16Array(across * (along + 1) * 4);
    for (let q = 0, k = 0; q <= along; q++)
      for (let i = 0; i < across; i++, k++) {
        const j = piece * along + q;
        const at = place(i, j);
        const a = place(i - (i & 1), j - (q & 1));
        const b = place(i + (i & 1), j + (q & 1));
        for (let d = 0; d < 3; d++) {
          out[k * 3 + d] = points[at + d];
          const move = (points[a + d] + points[b + d]) / 2 - points[at + d];
          shift[k * 4 + d] = Math.max(-1, Math.min(1, move / SHIFT_MAX)) * 32767;
        }
        shift[k * 4 + 3] = Math.min(1, (i * by + 0.5) / COLS) * 32767;
      }
    return { points: out, shift };
  });
}

/** The triangles of a piece at one fineness: the same for every piece. */
export function weave(level: number): Uint16Array {
  const across = COLS / 2 ** level + 1;
  const along = ((PIECE / PERIOD) * ROWS) / 2 ** level;
  const index = new Uint16Array((across - 1) * along * 6);
  let k = 0;
  for (let j = 0; j < along; j++)
    for (let i = 0; i < across - 1; i++) {
      const a = j * across + i;
      const c = a + across;
      index.set([a, a + 1, c + 1, a, c + 1, c], k);
      k += 6;
    }
  return index;
}

/** The river's face: a ribbon along the winding middle, PERIOD long. */
export function ribbon(): { points: Float32Array; index: Uint16Array } {
  const across = 9;
  const points = new Float32Array((PERIOD + 1) * across * 3);
  for (let j = 0, k = 0; j <= PERIOD; j++)
    for (let i = 0; i < across; i++) {
      const u = (i / (across - 1)) * 10 - 5;
      points[k++] = middle(j) + u * Math.sqrt(1 + slope(j) ** 2);
      points[k++] = 0;
      points[k++] = -j;
    }
  const index: number[] = [];
  for (let j = 0; j < PERIOD; j++)
    for (let i = 0; i < across - 1; i++) {
      const a = j * across + i;
      const c = a + across;
      index.push(a, a + 1, c + 1, a, c + 1, c);
    }
  return { points, index: Uint16Array.from(index) };
}
