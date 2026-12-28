/*
 * The countries and states Karman works in, as they lie on the globe: their outlines (shapes.json, from Natural Earth),
 * where each one's middle is, and whether a point lies in one.
 */
import SHAPES from "./shapes.json";

/** Longitude, then latitude, in degrees. */
export type Spot = readonly [number, number];
export const SLUGS = Object.keys(SHAPES) as (keyof typeof SHAPES)[];
export type Slug = (typeof SLUGS)[number];
export const isSlug = (s: string): s is Slug => (SLUGS as string[]).includes(s);

export const RINGS = Object.fromEntries(
  SLUGS.map((s) => [
    s,
    SHAPES[s].map((flat) =>
      Array.from(
        { length: flat.length / 2 },
        (_, i): Spot => [flat[i * 2] / 100, flat[i * 2 + 1] / 100]
      )
    ),
  ])
) as Record<Slug, Spot[][]>;

/** The largest ring's own box: small islands far off would pull the middle out to sea. */
function boxOf(slug: Slug) {
  const main = RINGS[slug].reduce((a, b) => (b.length > a.length ? b : a));
  const xs = main.map((p) => p[0]);
  const ys = main.map((p) => p[1]);
  const [west, east] = [Math.min(...xs), Math.max(...xs)];
  const [south, north] = [Math.min(...ys), Math.max(...ys)];
  return {
    north,
    middle: [(west + east) / 2, (south + north) / 2] as Spot,
    size: Math.max(east - west, north - south),
  };
}
export const PLACE = Object.fromEntries(SLUGS.map((s) => [s, boxOf(s)])) as Record<
  Slug,
  ReturnType<typeof boxOf>
>;

const within = ([x, y]: Spot, ring: Spot[]) => {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) is = !is;
  }
  return is;
};

/** The place at a point. `reach`: how many degrees beside a small one still count as it, for a finger. */
export function placeIn(at: Spot, reach = 0): Slug | null {
  const hit = SLUGS.find((s) => RINGS[s].some((ring) => within(at, ring)));
  if (hit || !reach) return hit ?? null;
  const far = (s: Slug) => Math.hypot(PLACE[s].middle[0] - at[0], PLACE[s].middle[1] - at[1]);
  const near = SLUGS.reduce((a, b) => (far(b) < far(a) ? b : a));
  return far(near) < PLACE[near].size / 2 + reach ? near : null;
}

/** The way round from one longitude to another, the short way. */
export const round = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** Karman's places lie in two stretches of the Earth: the American South, and Morocco to Bangladesh. */
const STRETCHES = [
  [-90, 16],
  [40, 56],
] as const;
/** How fast it turns by itself with this longitude in front, in degrees a second: slowly past a stretch, quicker over
 *  the oceans between. */
export function pace(lon: number): number {
  const off = Math.min(...STRETCHES.map(([mid, half]) => Math.abs(round(mid, lon)) - half));
  return 3.2 + 11 * Math.min(1, Math.max(0, off - 6) / 30);
}
