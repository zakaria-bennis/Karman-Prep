// Plants the forest: where each of the square's two hundred thousand trees stands, what it is, its own colour
// and height, and how far up it the shadow of its neighbours and of the hills reaches, by sun and by moon.
// It is worked out as the page loads, the same every time, so it costs nothing to download.
import { AHEAD, GRID, SIDE, groundAt, random, toward, wrap } from "./land";
import TREES from "./trees.json";

/** The square is planted in PLOTS by PLOTS plots, which are drawn or left out whole. */
export const PLOTS = 32;
const ROWS = 448;
/** Heights up a tree are kept in 1/255ths of this many metres. */
export const TALL = 34;

export interface Forest {
  /** For each tree: x, y, ground height, size. Plot after plot, the nearest to the camera first. */
  spot: Float32Array;
  /** For each tree: red, green, blue, rank, then kind, sun's shadow, moon's shadow, and a number of its own. */
  look: Uint8Array;
  /** Where each plot's trees start, and one more for the end. */
  start: Uint32Array;
  /** The lowest and the highest ground of each plot. */
  low: Float32Array;
  high: Float32Array;
  /** The canopy from straight above, `size` dots a side: tree colour with how sunlit it is; then how moonlit,
   *  how high in its crown, and nothing. For the hills too far off for single trees. */
  size: number;
  fromAbove: Uint8Array<ArrayBuffer>;
  fromAbove2: Uint8Array<ArrayBuffer>;
}

type Colour = readonly [number, number, number];
const GOLD: Colour = [0.5, 0.3, 0.06];
const AMBER: Colour = [0.46, 0.205, 0.045];
const ORANGE: Colour = [0.42, 0.135, 0.036];
const RUST: Colour = [0.27, 0.095, 0.036];
const RED: Colour = [0.3, 0.05, 0.03];
const LIME: Colour = [0.3, 0.26, 0.065];
const OLIVE: Colour = [0.135, 0.14, 0.045];
const DARK: Colour = [0.04, 0.066, 0.036];
const GREY: Colour = [0.25, 0.185, 0.13];
/** What each kind may wear in autumn (the order of KINDS in scripts/dev/forest-trees.py). */
const WEAR: readonly (readonly Colour[])[] = [
  [RED, ORANGE, ORANGE, AMBER, RED],
  [RUST, RUST, AMBER, OLIVE, RUST],
  [AMBER, GOLD, RUST, ORANGE, AMBER],
  [GOLD, LIME, GOLD, OLIVE, AMBER],
  [GOLD, GOLD, LIME, GOLD, AMBER],
  [GOLD, GOLD, GOLD, LIME, GOLD],
  [GREY, RUST, GREY, AMBER, GREY],
  [DARK],
  [DARK],
  [DARK],
  [GOLD, AMBER, LIME],
];

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function plant(ground: Float32Array, noise: Uint8Array, noiseSize: number, size: number): Forest {
  const next = random(5);
  const count = ROWS * ROWS;
  const soft = (x: number, y: number, times: number, band: number) => {
    const i = Math.floor(wrap((x / SIDE) * times, 1) * noiseSize);
    const j = Math.floor(wrap((y / SIDE) * times, 1) * noiseSize);
    return noise[(j * noiseSize + i) * 4 + band] / 255;
  };
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const scale = new Float32Array(count);
  const kind = new Uint8Array(count);
  const tint = new Float32Array(count * 3);
  const gap = SIDE / ROWS;
  for (let j = 0, k = 0; j < ROWS; j++)
    for (let i = 0; i < ROWS; i++, k++) {
      const px = wrap((i + 0.5 * (j % 2) + 0.5 + (next() - 0.5) * 0.85) * gap, SIDE);
      const py = wrap((j + 0.5 + (next() - 0.5) * 0.85) * gap, SIDE);
      const h = groundAt(ground, px, py);
      x[k] = px;
      y[k] = py;
      z[k] = h;
      // evergreens keep together: in stands, along the hollows, and here and there alone
      const stand = soft(px, py, 3, 0) * 0.75 + soft(px, py, 9, 1) * 0.45;
      const dark = smooth(0.62, 0.8, stand) * 0.85 + smooth(70, 10, h) * 0.18 + 0.07;
      const patch = soft(px + 700, py, 5, 0) * 0.6 + soft(px, py + 300, 14, 1) * 0.4;
      const pick = next();
      if (next() < dark) kind[k] = pick < 0.45 ? 7 : pick < 0.72 ? 8 : pick < 0.92 ? 9 : 10;
      else {
        const t = patch + (next() - 0.5) * 0.42;
        if (t < 0.36) kind[k] = pick < 0.5 ? 4 : pick < 0.75 ? 5 : 3;
        else if (t < 0.52) kind[k] = pick < 0.5 ? 2 : pick < 0.8 ? 3 : 0;
        else if (t < 0.66) kind[k] = pick < 0.55 ? 0 : 1;
        else kind[k] = pick < 0.6 ? 1 : 2;
        if (next() < 0.05) kind[k] = 6;
      }
      const grown = 0.74 + 0.2 * soft(px, py, 7, 1) + (next() + next()) * 0.17;
      scale[k] = grown * (next() < 0.12 ? 0.72 : 1);
      const wear = WEAR[kind[k]];
      const a = wear[Math.floor(next() * wear.length)];
      const b = wear[Math.floor(next() * wear.length)];
      const mix = next();
      const light = 0.72 + 0.56 * next();
      for (let c = 0; c < 3; c++) tint[k * 3 + c] = (a[c] + (b[c] - a[c]) * mix) * light;
    }

  // the tops of the crowns on a grid, to see what stands between a tree and the light
  const cells = 1024;
  const cell = SIDE / cells;
  const tops = new Float32Array(cells * cells);
  for (let k = 0; k < count; k++) {
    const about = TREES.kinds[kind[k]];
    const r = about.half * scale[k];
    const reach = Math.ceil(r / cell);
    const ci = Math.round(x[k] / cell);
    const cj = Math.round(y[k] / cell);
    const needle = kind[k] >= 7;
    for (let dj = -reach; dj <= reach; dj++)
      for (let di = -reach; di <= reach; di++) {
        const d = Math.hypot((ci + di) * cell - x[k], (cj + dj) * cell - y[k]) / r;
        if (d >= 1) continue;
        const h = z[k] + about.high * scale[k] * (needle ? 1 - 0.8 * d : 0.62 + 0.36 * Math.sqrt(1 - d * d));
        const o = wrap(cj + dj, cells) * cells + wrap(ci + di, cells);
        if (h > tops[o]) tops[o] = h;
      }
  }
  const shadow = (light: number[], k: number) => {
    const [dx, dy] = toward(light[0]);
    const rise = Math.tan((light[1] * Math.PI) / 180);
    let most = z[k];
    for (let d = TREES.kinds[kind[k]].half * scale[k] + 2; d < 1100; d *= d < 60 ? 1.32 : 1.2) {
      const px = x[k] + dx * d;
      const py = y[k] + dy * d;
      const top =
        d < 60
          ? tops[wrap(Math.round(py / cell), cells) * cells + wrap(Math.round(px / cell), cells)]
          : groundAt(ground, px, py) + 13;
      most = Math.max(most, top - d * rise);
    }
    return Math.min(1, (most - z[k]) / TALL);
  };

  // in plots, and in each plot the nearest first: the camera always looks the same way
  const plotOf = (k: number) =>
    Math.min(PLOTS - 1, Math.floor((y[k] / SIDE) * PLOTS)) * PLOTS +
    Math.min(PLOTS - 1, Math.floor((x[k] / SIDE) * PLOTS));
  const key = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const near = (x[k] * AHEAD[0] + y[k] * AHEAD[1]) / (SIDE * 2);
    key[k] = Math.floor((plotOf(k) + near) * 4096) * count + k;
  }
  key.sort();
  const out: Forest = {
    spot: new Float32Array(count * 4),
    look: new Uint8Array(count * 8),
    start: new Uint32Array(PLOTS * PLOTS + 1),
    low: new Float32Array(PLOTS * PLOTS).fill(Infinity),
    high: new Float32Array(PLOTS * PLOTS).fill(-Infinity),
    size,
    fromAbove: new Uint8Array(size * size * 4),
    fromAbove2: new Uint8Array(size * size * 4),
  };
  const best = new Float32Array(size * size);
  const dot = SIDE / size;
  for (let n = 0; n < count; n++) {
    const k = key[n] % count;
    const plot = plotOf(k);
    out.start[plot + 1] = n + 1;
    out.low[plot] = Math.min(out.low[plot], z[k]);
    out.high[plot] = Math.max(out.high[plot], z[k]);
    out.spot.set([x[k], y[k], z[k], scale[k]], n * 4);
    const about = TREES.kinds[kind[k]];
    const bySun = shadow(TREES.sun, k);
    const byMoon = shadow(TREES.moon, k);
    const rgb = [0, 1, 2].map((c) => Math.sqrt(Math.min(1, tint[k * 3 + c])) * 255);
    out.look.set(
      [...rgb, next() * 255, kind[k], bySun * 255, byMoon * 255, next() * 255],
      n * 8
    );
    const tall = (about.high * scale[k]) / TALL;
    const lit = (s: number) => 255 * (1 - smooth(tall * 0.35, tall * 1.0, s));
    const r = about.half * scale[k] * (kind[k] >= 7 ? 0.8 : 1);
    const reach = Math.ceil(r / dot);
    const ci = Math.round(x[k] / dot);
    const cj = Math.round(y[k] / dot);
    for (let dj = -reach; dj <= reach; dj++)
      for (let di = -reach; di <= reach; di++) {
        const d = Math.hypot((ci + di) * dot - x[k], (cj + dj) * dot - y[k]) / r;
        if (d >= 1) continue;
        const dome = 0.25 + 0.75 * Math.sqrt(1 - d * d);
        const o = wrap(cj + dj, size) * size + wrap(ci + di, size);
        if (dome * tall <= best[o]) continue;
        best[o] = dome * tall;
        out.fromAbove[o * 4] = rgb[0];
        out.fromAbove[o * 4 + 1] = rgb[1];
        out.fromAbove[o * 4 + 2] = rgb[2];
        out.fromAbove[o * 4 + 3] = lit(bySun);
        out.fromAbove2[o * 4] = lit(byMoon);
        out.fromAbove2[o * 4 + 1] = dome * 255;
      }
  }
  for (let p = 1; p <= PLOTS * PLOTS; p++) out.start[p] = Math.max(out.start[p], out.start[p - 1]);
  return out;
}

/** The slope of the ground, for the far hills' light: across, along (both about 128), and the height. */
export function slopes(ground: Float32Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(GRID * GRID * 4);
  const two = (2 * SIDE) / GRID;
  for (let j = 0, o = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++, o += 4) {
      const at = (a: number, b: number) => ground[((b + GRID) % GRID) * GRID + ((a + GRID) % GRID)];
      const gx = (at(i + 1, j) - at(i - 1, j)) / two;
      const gy = (at(i, j + 1) - at(i, j - 1)) / two;
      const n = 127 / Math.sqrt(1 + gx * gx + gy * gy);
      out[o] = 128 - gx * n;
      out[o + 1] = 128 - gy * n;
      out[o + 2] = Math.min(255, (at(i, j) / 320) * 255);
      out[o + 3] = 255;
    }
  return out;
}
