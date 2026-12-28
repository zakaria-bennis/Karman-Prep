/*
 * The countries on the globe: their borders (shapes.json, from Natural Earth), where each one's middle is, whether a
 * point lies in one, and the sheet the shader reads them from.
 */
import SHAPES from "./shapes.json";

/** Longitude, then latitude, in degrees. */
export type Spot = readonly [number, number];
export const SLUGS = Object.keys(SHAPES) as (keyof typeof SHAPES)[];
export type Slug = (typeof SLUGS)[number];
export const isSlug = (s: string): s is Slug => (SLUGS as string[]).includes(s);

const RINGS = Object.fromEntries(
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
    west,
    north,
    middle: [(west + east) / 2, (south + north) / 2] as Spot,
    size: Math.max(east - west, north - south),
  };
}
export const COUNTRY = Object.fromEntries(SLUGS.map((s) => [s, boxOf(s)])) as Record<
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

/** The country at a point. `reach`: how many degrees beside a small country still count as it, for a finger. */
export function countryIn(at: Spot, reach = 0): Slug | null {
  const hit = SLUGS.find((s) => RINGS[s].filter((ring) => within(at, ring)).length % 2 === 1);
  if (hit || !reach) return hit ?? null;
  const far = (s: Slug) => Math.hypot(COUNTRY[s].middle[0] - at[0], COUNTRY[s].middle[1] - at[1]);
  const near = SLUGS.reduce((a, b) => (far(b) < far(a) ? b : a));
  return far(near) < COUNTRY[near].size / 2 + reach ? near : null;
}

const TILE = 512;
/** Each country's square on the sheet: west edge, north edge, and degrees across. */
export const squareOf = (slug: Slug): [number, number, number] => {
  const { middle, size } = COUNTRY[slug];
  const wide = size * 1.16 + 1;
  return [middle[0] - wide / 2, middle[1] + wide / 2, wide];
};

/** All eight drawn on one sheet: red is the land, green deepens toward the border, blue is the border itself. */
export function sheet(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = TILE * 4;
  canvas.height = TILE * 2;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.lineJoin = "round";
  SLUGS.forEach((slug, i) => {
    const [west, north, wide] = squareOf(slug);
    const k = TILE / wide;
    const [ox, oy] = [(i % 4) * TILE, Math.floor(i / 4) * TILE];
    const path = new Path2D();
    for (const ring of RINGS[slug]) {
      ring.forEach(([x, y], n) => {
        const p = [ox + (x - west) * k, oy + (north - y) * k] as const;
        if (n) path.lineTo(...p);
        else path.moveTo(...p);
      });
      path.closePath();
    }
    c.save();
    c.beginPath();
    c.rect(ox, oy, TILE, TILE);
    c.clip();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = "#f00";
    c.fill(path, "evenodd");
    c.strokeStyle = "#00f";
    c.lineWidth = 0.22 * k;
    c.stroke(path);
    c.clip(path, "evenodd");
    c.strokeStyle = "rgb(0 255 0 / 0.1)";
    for (let step = 1; step <= 10; step++) {
      c.lineWidth = 0.24 * k * step;
      c.stroke(path);
    }
    c.restore();
  });
  return canvas;
}
