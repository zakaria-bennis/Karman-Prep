// Real fire for the time trial's stopwatch (WayFire.tsx): a small simulation of hot gas, not a drawing of flames.
// Fuel burns along the lower rim of the watch; the heat rises, is dragged round the case, curls, cools and goes out,
// which is what makes a flame look like one. It is solved on a coarse grid (stable fluids, Stam 1999), so a phone does
// it in a few thousandths of a second, and stretched smoothly over the picture. Pure: no page and no clock in here.

/** Where the stopwatch stands in its picture (WayArtMore.tsx, in units of the drawing): the fire is lit round the
 *  same circle. Here, so the page brings the fire to the browser without the ten drawings. */
export const WATCH = { x: 100, y: 138, r: 58 };

/** Cells across and down. */
export const W = 104;
export const H = 110;
const N = W * H;
/** Dots of the picture to one cell, each way. */
export const FINE = 3;
/** Rounds of the pressure solver: enough for the curls to hold. */
const PRESSURE = 14;

export interface Watch {
  /** Its center and outer radius, in cells. */
  x: number;
  y: number;
  r: number;
}

/** The same numbers every time, so the still picture is the same for everyone. */
const chance = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export class Fire {
  heat = new Float32Array(N);
  private heat2 = new Float32Array(N);
  private u = new Float32Array(N);
  private v = new Float32Array(N);
  private u2 = new Float32Array(N);
  private v2 = new Float32Array(N);
  private p = new Float32Array(N);
  private div = new Float32Array(N);
  private curl = new Float32Array(N);
  /** 1 inside the watch, where no gas goes. */
  private solid = new Uint8Array(N);
  private rim: { at: number; angle: number }[] = [];
  private t = 0;
  private rnd = chance(7);

  constructor(watch: Watch) {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x - watch.x;
        const dy = y - watch.y;
        const d = Math.hypot(dx, dy);
        if (d < watch.r - 1) this.solid[y * W + x] = 1;
        // it burns in a thin ring round the case, from the bottom up both sides
        else if (d < watch.r + 3.4 && dy > -watch.r * 0.8)
          this.rim.push({ at: y * W + x, angle: Math.atan2(dy, dx) });
      }
  }

  /** One step of about a sixtieth of a second. */
  step() {
    const { heat, u, v, solid } = this;
    this.t += 1 / 60;
    const t = this.t;
    // fuel: tongues that wander along the rim, so the flames part and join instead of standing in a row
    for (const { at, angle } of this.rim) {
      const wave =
        0.5 +
        0.3 * Math.sin(angle * 5 + t * 3.1) +
        0.26 * Math.sin(angle * 9 - t * 4.7 + 1.3) +
        0.2 * Math.sin(angle * 17 + t * 7.9);
      const fuel = Math.max(0, wave) * (0.72 + 0.56 * this.rnd());
      heat[at] = Math.max(heat[at], Math.min(1.15, fuel * 1.25));
    }
    // hot gas rises, and leans a little to the left: the watch is racing to the right
    for (let i = 0; i < N; i++) {
      if (solid[i]) continue;
      v[i] -= heat[i] * 0.105;
      u[i] -= heat[i] * 0.016;
    }
    this.swirl();
    this.project();
    this.carry(this.u2, u, 0.992);
    this.carry(this.v2, v, 0.992);
    this.carry(this.heat2, heat, 1);
    [this.u, this.u2] = [this.u2, this.u];
    [this.v, this.v2] = [this.v2, this.v];
    [this.heat, this.heat2] = [this.heat2, this.heat];
    // it cools as it climbs, the thin edges first, which is what cuts a flame into tongues
    const h = this.heat;
    for (let i = 0; i < N; i++) h[i] = Math.max(0, h[i] * 0.984 - 0.0048);
  }

  /** Puts back the small curls a coarse grid smooths away. */
  private swirl() {
    const { u, v, curl, solid } = this;
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        curl[i] = (v[i + 1] - v[i - 1] - u[i + W] + u[i - W]) * 0.5;
      }
    for (let y = 2; y < H - 2; y++)
      for (let x = 2; x < W - 2; x++) {
        const i = y * W + x;
        if (solid[i]) continue;
        const gx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]);
        const gy = Math.abs(curl[i + W]) - Math.abs(curl[i - W]);
        const g = Math.hypot(gx, gy) + 1e-5;
        u[i] += (gy / g) * curl[i] * 0.2;
        v[i] -= (gx / g) * curl[i] * 0.2;
      }
  }

  /** Gas cannot pile up or pass through the watch: what flows in flows out round it. */
  private project() {
    const { u, v, p, div, solid } = this;
    for (let i = 0; i < N; i++) if (solid[i]) u[i] = v[i] = 0;
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        div[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + W] - v[i - W]);
        p[i] *= 0.8;
      }
    for (let k = 0; k < PRESSURE; k++)
      for (let y = 1; y < H - 1; y++)
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (solid[i]) continue;
          const c = p[i];
          p[i] =
            (div[i] +
              (solid[i - 1] ? c : p[i - 1]) +
              (solid[i + 1] ? c : p[i + 1]) +
              (solid[i - W] ? c : p[i - W]) +
              (solid[i + W] ? c : p[i + W])) /
            4;
        }
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (solid[i]) continue;
        const c = p[i];
        u[i] -= 0.5 * ((solid[i + 1] ? c : p[i + 1]) - (solid[i - 1] ? c : p[i - 1]));
        v[i] -= 0.5 * ((solid[i + W] ? c : p[i + W]) - (solid[i - W] ? c : p[i - W]));
      }
  }

  /** Everything is carried along by the gas itself. */
  private carry(to: Float32Array, from: Float32Array, keep: number) {
    const { u, v } = this;
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const sx = Math.min(W - 1.501, Math.max(0.5, x - u[i]));
        const sy = Math.min(H - 1.501, Math.max(0.5, y - v[i]));
        const x0 = sx | 0;
        const y0 = sy | 0;
        const fx = sx - x0;
        const fy = sy - y0;
        const a = y0 * W + x0;
        to[i] =
          keep *
          ((from[a] * (1 - fx) + from[a + 1] * fx) * (1 - fy) +
            (from[a + W] * (1 - fx) + from[a + W + 1] * fx) * fy);
      }
  }

  /** The colors of burning gas by its heat, see-through where it is thin. Drawn FINE times finer than the grid: the
   *  heat is smoothed first and colored after, so a flame's edge is clean and not a stair of cells. `across` is the
   *  width of the picture, which may go on past the fire. */
  paint(out: Uint8ClampedArray, across = W * FINE) {
    const { heat } = this;
    for (let y = 0; y < (H - 1) * FINE; y++) {
      const y0 = (y / FINE) | 0;
      const fy = y / FINE - y0;
      // the tallest flames thin out before the picture's top edge
      const thin = Math.min(1, y / FINE / 16);
      for (let x = 0; x < (W - 1) * FINE; x++) {
        const x0 = (x / FINE) | 0;
        const a = y0 * W + x0;
        const o = (y * across + x) * 4;
        const p = heat[a];
        const q = heat[a + 1];
        const r = heat[a + W];
        const s = heat[a + W + 1];
        if (p + q + r + s < 0.05) {
          out[o + 3] = 0;
          continue;
        }
        const fx = x / FINE - x0;
        const t = (p + (q - p) * fx) * (1 - fy) + (r + (s - r) * fx) * fy;
        const c = Math.min(255, (t * 255) | 0) * 4;
        out[o] = GLOW[c];
        out[o + 1] = GLOW[c + 1];
        out[o + 2] = GLOW[c + 2];
        out[o + 3] = GLOW[c + 3] * thin;
      }
    }
  }
}

/** heat, red, green, blue, how solid: a dull red edge, orange, yellow, and a pale heart. */
const STOPS = [
  [0, 120, 14, 4, 0],
  [0.07, 158, 24, 6, 0],
  [0.17, 206, 44, 8, 0.62],
  [0.32, 240, 92, 14, 0.92],
  [0.52, 253, 152, 32, 0.97],
  [0.74, 255, 206, 84, 1],
  [1, 255, 243, 190, 1],
];
const GLOW = (() => {
  const g = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    const k = Math.max(
      1,
      STOPS.findIndex((s) => s[0] >= t)
    );
    const [a, b] = [STOPS[k - 1], STOPS[k]];
    const f = (t - a[0]) / (b[0] - a[0]);
    for (let c = 0; c < 4; c++) {
      const value = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
      g[i * 4 + c] = c === 3 ? value * 255 : value;
    }
  }
  return g;
})();
