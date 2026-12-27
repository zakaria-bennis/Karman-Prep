/*
 * The ground on a grassy bald in the Great Smoky Mountains: a mountaintop with no trees on it, only grass and
 * flame azaleas, and the ridges all round and below. A worn trail runs along it and down toward its far edge, where
 * the ground falls away. Everything that stands here asks this file how high the ground is, and where things are.
 */
import { dice, smooth } from "../numbers";
import type { Spot } from "../pieces";

/** Where the meadow ends and the mountain falls away. */
export const EDGE = -39;
/** The walk while the page is read, and how much farther it goes over the page's last part. */
export const WALK = { from: 1.5, to: -23.5, end: -36.5 };
/** How high the visitor's eye is above the trail. */
export const EYE = 1.58;

/** The trail: how far to one side it is, at each step along the bald. The ground shader draws the same line. */
export const trail = (z: number) => Math.sin(z * 0.13 + 0.4) * 0.9 + Math.sin(z * 0.31) * 0.2;

export function ground(x: number, z: number): number {
  const along = 0.082 * Math.min(0, z) - 5.5 * smooth(EDGE + 1, EDGE - 9, z) ** 1.5;
  const off = Math.abs(x - trail(z) * 0.5);
  const crown = -0.0045 * off * off - 0.085 * Math.max(0, off - 15) ** 2;
  const swell =
    Math.sin(x * 0.23 + 1.3) * 0.13 +
    Math.sin(z * 0.19 + x * 0.07) * 0.16 +
    Math.sin(x * 0.61 + z * 0.4) * 0.04;
  // the trail is worn a little into the turf
  const worn = -0.05 * smooth(0.55, 0.1, Math.abs(x - trail(z)));
  return along + crown + swell + worn;
}

/** The azaleas the visitor walks right past, one for each quarter of the page: beside the words, never on them. */
const BESIDE: readonly (readonly [z: number, off: number, size: number])[] = [
  [-2.6, 2.75, 1.8],
  [-8.6, 2.9, 2.05],
  [-14.4, 2.7, 1.85],
  [-20.6, 3.0, 2.15],
  [-26.8, 2.75, 1.9],
  [-31.5, -2.9, 2.0],
];
/** The last two, a gate onto the valley. */
const GATE: readonly (readonly [z: number, off: number, size: number])[] = [
  [-37.2, 3.1, 2.5],
  [-37.6, -3.0, 2.3],
];

export type Shrubs = { near: Spot[]; far: Spot[] };
/** Every azalea on the bald: the ones beside the trail, and the rest scattered over the meadow. */
export function shrubs(small: boolean): Shrubs {
  const next = dice(1934);
  const spot = (x: number, z: number, size: number): Spot => ({
    at: [x, ground(x, z) - 0.04, z],
    size,
    turn: next() * 6.28,
    seed: next(),
    sway: 1,
  });
  const near = [...BESIDE, ...GATE].map(([z, off, size]) => spot(trail(z) + off, z, size));
  const far: Spot[] = [];
  const want = small ? 30 : 52;
  for (let tries = 0; far.length < want && tries < 3000; tries++) {
    const z = 3 + next() * (EDGE - 5);
    const side = next() < 0.42 ? 1 : -1;
    const x = trail(z) + side * (3.6 + next() ** 1.5 * 15);
    if ([...near, ...far].some((s) => Math.hypot(s.at[0] - x, s.at[2] - z) < 2.6)) continue;
    far.push(spot(x, z, 1.3 + next() * 1.3));
  }
  // the nearest first, so the graphics card can skip what they hide
  const order = (a: Spot, b: Spot) => b.at[2] - a.at[2];
  return { near: near.sort(order), far: far.sort(order) };
}

/** Tufts of mountain oat grass: thick beside the trail, thinner farther off, none on the trail itself. */
export function tufts(small: boolean): Spot[] {
  const next = dice(77);
  const out: Spot[] = [];
  const want = small ? 900 : 2700;
  for (let tries = 0; out.length < want && tries < 20000; tries++) {
    const z = 4 + next() * (EDGE - 5.5);
    const off = (next() < 0.5 ? -1 : 1) * (0.4 + next() ** 1.6 * 8.5);
    const x = trail(z) + off;
    out.push({
      at: [x, ground(x, z) - 0.02, z],
      size: 0.34 + next() * 0.36,
      turn: next() * 6.28,
      seed: next(),
      sway: 1,
    });
  }
  // the nearest first, so the graphics card can skip what they hide
  return out.sort((a, b) => b.at[2] - a.at[2]);
}

/** The ground the shade picture covers: from `x`, `z`, so far each way. */
export const SHADE = { x: -24, z: -46, wide: 48, long: 52, cols: 96, rows: 104 } as const;
/** The way the low sun throws a shadow along the ground, for each unit of height (shaders.ts has the same sun). */
const THROW: readonly [number, number] = [-1.5, 1.33];
/** Where the azaleas' long morning shadows lie, 0 to 255, for the ground and the grass to read. */
export function shade({ near, far }: Shrubs): Uint8Array {
  const { cols, rows } = SHADE;
  const dark = new Float32Array(cols * rows);
  for (const { at, size } of [...near, ...far]) {
    const r = size * 0.52;
    const reach = size * 0.62;
    // a few soft rounds along the shadow's length make one long one
    for (let k = 0; k <= 6; k++) {
      const [cx, cz] = [at[0] + THROW[0] * reach * (k / 6), at[2] + THROW[1] * reach * (k / 6)];
      const wide = r * (1 - k * 0.07);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const x = SHADE.x + ((i + 0.5) / cols) * SHADE.wide;
          const z = SHADE.z + ((j + 0.5) / rows) * SHADE.long;
          const d = Math.hypot(x - cx, z - cz) / wide;
          if (d < 1.5)
            dark[j * cols + i] = Math.max(
              dark[j * cols + i],
              smooth(1.35, 0.35, d) * (1 - k * 0.06)
            );
        }
    }
  }
  return Uint8Array.from(dark, (v) => Math.round(v * 255));
}
