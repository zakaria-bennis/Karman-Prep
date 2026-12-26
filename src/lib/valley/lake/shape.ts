/*
 * The half-frozen lake as numbers: where its water, its ice and its loose pieces lie. Plain arithmetic, so it is
 * tested without a graphics card (shape.test.ts). x is across and z runs back toward the eye, as Three.js has it.
 *
 * Founder, 2026-12-24: ice on the banks only, growing out of their snow, with small broken pieces in the middle.
 */
import { heightAt, middle, type Heights } from "../land";
import { LEVEL } from "../shader";

/** How far in front of the eye the word stands. */
export const WORD_AT = 5.1;
/** Half the open water kept clear for the word. */
const WORD_HALF = 1.72;
/** What the picture of the ice covers, across and along, from just behind the eye. */
export const ICE = { w: 16, d: 26, back: 1 } as const;
/** What the water that answers the pointer covers, from a little in front of the eye. */
export const WAVES = { w: 7.4, d: 9.2, front: 0.6 } as const;

/** The eye over the lake: how high it is, what it looks at, and how far off that is. */
export const EYE = { up: 0.68, at: 0.7, far: 5 } as const;

/** How far down the screen, 0 to 1, the word's foot stands for a view this many degrees tall. */
export const footOfWord = (fov: number) => {
  const down = (EYE.up - LEVEL) / WORD_AT + (EYE.at - EYE.up) / EYE.far;
  return 0.5 + down / Math.tan((fov * Math.PI) / 360) / 2;
};

/** Where a lake lies: the eye stands at z, over the middle of the water at x. */
export interface Spot {
  x: number;
  z: number;
}

/** The lake below a place on the camera's way (`y` along the valley). */
export const spotAt = (y: number): Spot => ({ x: middle(y + 5) * 0.8, z: -y });

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** The same numbers in the same order every time. */
export const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const TABLE = Float32Array.from({ length: 65536 }, dice(9));
function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const at = (m: number, n: number) => TABLE[(m & 255) + (n & 255) * 256];
  const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
  const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
  return a + (b - a) * fy;
}
const rough = (x: number, y: number) =>
  noise(x, y) * 0.52 +
  noise(x * 2.1, y * 2.1) * 0.27 +
  noise(x * 4.3, y * 4.3) * 0.14 +
  noise(x * 8.9, y * 8.9) * 0.07;

/** How far each square of the picture is from the nearest bank: two sweeps over it. 0 on land. */
export function shores(land: Uint8Array, n: number): Float32Array {
  const ux = ICE.w / n;
  const uz = ICE.d / n;
  const ud = Math.hypot(ux, uz);
  const d = Float32Array.from(land, (l) => (l ? 0 : 1e3));
  const from = (k: number, q: number, step: number) => {
    if (d[q] + step < d[k]) d[k] = d[q] + step;
  };
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const k = j * n + i;
      from(k, k - 1, ux);
      from(k, k - n, uz);
      from(k, k - n - 1, ud);
      from(k, k - n + 1, ud);
    }
  for (let j = n - 2; j > 0; j--)
    for (let i = n - 2; i > 0; i--) {
      const k = j * n + i;
      from(k, k + 1, ux);
      from(k, k + n, uz);
      from(k, k + n + 1, ud);
      from(k, k + n - 1, ud);
    }
  return d;
}

/** More than 0 where the lake is frozen: a narrow shelf that follows the bank, wider where the shore bends in,
 *  and never where the word stands. */
function frozen(x: number, z: number, bank: number, spot: Spot): number {
  const wide = 0.1 + 0.36 * smooth(clamp((rough(x * 0.55 + 3, z * 0.55 + 11) - 0.32) / 0.36));
  const f =
    wide -
    bank +
    (rough(x * 2.6 + 7, z * 2.6) - 0.5) * 0.2 +
    (rough(x * 9, z * 9 + 30) - 0.5) * 0.05;
  const word = Math.max(Math.abs(x - spot.x) - WORD_HALF, Math.abs(spot.z - WORD_AT - z) - 0.3);
  return Math.min(f, word);
}

export interface Ice {
  /** Squares across and along the picture. */
  n: number;
  /** More than 0 where there is ice. */
  field: Float32Array;
  /** For the shaders, four numbers a square: the field, how much snow lies there, how far the bank is, and how
   *  high the land is over the water. */
  picture: Float32Array;
  /** The field at a place. */
  at(x: number, z: number): number;
}

/** Works out the ice. It takes a moment, so it stops for breath whenever `rest` says so and the page never
 *  waits for it. */
export async function makeIce(
  heights: Heights,
  spot: Spot,
  n: number,
  rest: () => Promise<void> | void
): Promise<Ice> {
  const left = spot.x - ICE.w / 2;
  const front = spot.z + ICE.back;
  const xs = (i: number) => left + ((i + 0.5) / n) * ICE.w;
  const zs = (j: number) => front - ((j + 0.5) / n) * ICE.d;
  const picture = new Float32Array(n * n * 4);
  const land = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const over = heightAt(heights, xs(i), -zs(j)) - LEVEL;
      picture[(j * n + i) * 4 + 3] = over;
      land[j * n + i] = over > 0 ? 1 : 0;
    }
    await rest();
  }
  const bank = shores(land, n);
  await rest();
  const field = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    const z = zs(j);
    for (let i = 0; i < n; i++) {
      const x = xs(i);
      const k = j * n + i;
      /* far out on the water, or up on the land, the exact number changes nothing */
      const f = bank[k] > 1.2 ? 0.46 - bank[k] : frozen(x, z, bank[k], spot);
      field[k] = f;
      picture[k * 4] = f;
      picture[k * 4 + 1] =
        f < -0.2
          ? 0
          : smooth(clamp((f - 0.095 + (rough(x * 4.3, z * 4.3 + 40) - 0.5) * 0.2) / 0.11));
      picture[k * 4 + 2] = bank[k];
    }
    await rest();
  }
  const at = (x: number, z: number) => {
    const i = Math.floor(clamp(((x - left) / ICE.w) * n, 0, n - 1));
    const j = Math.floor(clamp(((front - z) / ICE.d) * n, 0, n - 1));
    return field[j * n + i];
  };
  return { n, field, picture, at };
}

/** A loose piece of ice: where it wants to be, its size, and its outline round its own middle. */
export interface Piece {
  x: number;
  z: number;
  r: number;
  outline: [number, number][];
}

/** The word's own strip of water: no piece drifts through the letters. */
export const byWord = (x: number, z: number, r: number, spot: Spot, gap = 0.16) =>
  Math.abs(z - (spot.z - WORD_AT)) < gap + r && Math.abs(x - spot.x) < WORD_HALF;

/** Small pieces broken off the shelf: most lie near its edge, fewer and smaller toward the middle, in loose
 *  groups with clear water between them. */
export function breakOff(ice: Ice, heights: Heights, spot: Spot, count: number): Piece[] {
  const rand = dice(5);
  const out: Piece[] = [];
  for (let tries = 0; out.length < count && tries < count * 600; tries++) {
    const d = 3 + rand() ** 1.3 * 5.2;
    const z = spot.z - d;
    const x = spot.x + (rand() - 0.5) * 2 * Math.min(2.9, d * 0.56);
    const f = ice.at(x, z);
    const near = Math.exp(-Math.max(0, -f) / 0.3);
    const r = (0.014 + 0.085 * rand() ** 2) * (0.72 + 0.5 * near);
    if (rand() > 0.34 + 0.66 * near) continue;
    if (rough(x + 21, z * 0.8 + 5) + rand() * 0.26 + 0.1 * near < 0.5) continue;
    if (f > -0.03 - r || heightAt(heights, x, -z) > LEVEL - 0.04) continue;
    if (byWord(x, z, r, spot, 0.24)) continue;
    if (out.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r + 0.012)) continue;
    const corners = r < 0.03 ? 6 : 9 + Math.floor(rand() * 5);
    const long = 1 + rand() * 0.45;
    out.push({
      x,
      z,
      r,
      outline: Array.from({ length: corners }, (_, i) => {
        const a = ((i + (rand() - 0.5) * 0.85) / corners) * Math.PI * 2;
        const far = r * (0.76 + rand() * 0.34);
        return [Math.cos(a) * far * long, Math.sin(a) * far];
      }),
    });
  }
  return out;
}
