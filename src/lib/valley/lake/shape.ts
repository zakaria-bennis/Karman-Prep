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

/** A loose piece of ice: where it wants to be, how big it is (the radius of a disk of the same size), and its outline
 *  round its own middle. */
export interface Piece {
  x: number;
  z: number;
  r: number;
  outline: Point[];
}
type Point = [number, number];

/** The word's own strip of water: no piece drifts through the letters. */
export const byWord = (x: number, z: number, r: number, spot: Spot, gap = 0.16) =>
  Math.abs(z - (spot.z - WORD_AT)) < gap + r && Math.abs(x - spot.x) < WORD_HALF;

/** The size of an outline and its middle. */
function middleOf(o: Point[]) {
  let area = 0;
  let x = 0;
  let y = 0;
  o.forEach(([ax, ay], i) => {
    const [bx, by] = o[(i + 1) % o.length];
    const k = ax * by - bx * ay;
    area += k / 2;
    x += ((ax + bx) * k) / 6;
    y += ((ay + by) * k) / 6;
  });
  return { area: Math.abs(area), x: x / (area || 1), y: y / (area || 1) };
}

/** An outline cut in two along a line through a point. */
function crack(o: Point[], [px, py]: Point, angle: number): [Point[], Point[]] {
  const nx = Math.cos(angle);
  const ny = Math.sin(angle);
  const side = ([x, y]: Point) => (x - px) * nx + (y - py) * ny;
  const one: Point[] = [];
  const two: Point[] = [];
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length];
    const sa = side(a);
    const sb = side(b);
    (sa >= 0 ? one : two).push(a);
    if (sa >= 0 === sb >= 0) return;
    const t = sa / (sa - sb);
    const cut: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    one.push(cut);
    two.push([...cut]);
  });
  return [one, two];
}

/** Whether a place, measured from an outline's middle, lies inside it. */
export function inside(o: Point[], x: number, y: number): boolean {
  let odd = false;
  o.forEach(([ax, ay], i) => {
    const [bx, by] = o[(i + 1) % o.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  });
  return odd;
}

/** The corners of a floating piece are rubbed off a little. */
const worn = (o: Point[], by = 0.06): Point[] =>
  o.flatMap(([x, y], i) => {
    const [ax, ay] = o[(i + o.length - 1) % o.length];
    const [bx, by_] = o[(i + 1) % o.length];
    return [
      [x + (ax - x) * by, y + (ay - y) * by],
      [x + (bx - x) * by, y + (by_ - y) * by],
    ] as Point[];
  });

/** Ice as it breaks up on a real lake (founder, 2026-12-28: the pieces did not look real, "in terms of size"). It does
 *  not lie about in even crumbs. A plate comes away from the shelf and cracks, and its shards drift a hand apart with
 *  edges that still fit; a few are large, most are small, and the finest crumbs gather round them. Between the groups
 *  the water is clear. `near` is how close to the eye the first may lie, where the footer's last words begin; `wide`
 *  how far to each side, for each step away, the screen still shows. */
export async function breakOff(
  ice: Ice,
  heights: Heights,
  spot: Spot,
  { plates, crumbs, near, wide }: { plates: number; crumbs: number; near: number; wide: number },
  rest: () => Promise<void> | void
): Promise<Piece[]> {
  const rand = dice(11);
  const out: Piece[] = [];
  const afloat = (x: number, z: number) =>
    ice.at(x, z) < -0.02 && heightAt(heights, x, -z) < LEVEL - 0.02;
  /** Lays a piece down if all of it is on open water and clear of the word and of the others. */
  const lay = (at: Point[], room: number): boolean => {
    const m = middleOf(at);
    const r = Math.sqrt(m.area / Math.PI);
    const reach = Math.max(...at.map(([x, y]) => Math.hypot(x - m.x, y - m.y)));
    if (!at.every(([x, z]) => afloat(x, z)) || byWord(m.x, m.y, reach, spot, 0.2)) return false;
    if (spot.z - m.y - reach < near) return false;
    if (out.some((q) => Math.hypot(q.x - m.x, q.z - m.y) < (q.r + r) * 0.8 + room)) return false;
    const over = (q: Piece) =>
      at.some(([x, z]) => inside(q.outline, x - q.x, z - q.z)) ||
      q.outline.some(([x, z]) => inside(at, x + q.x, z + q.z));
    if (out.some(over)) return false;
    out.push({ x: m.x, z: m.y, r, outline: at.map(([x, y]) => [x - m.x, y - m.y]) });
    return true;
  };
  /** A rough outline round a place, longer one way than the other. */
  const rim = (x: number, z: number, r: number, corners: number): Point[] => {
    const long = 1 + rand() * 0.6;
    const lean = rand() * Math.PI;
    return Array.from({ length: corners }, (_, i) => {
      const a = ((i + (rand() - 0.5) * 0.7) / corners) * Math.PI * 2;
      const far = r * (0.82 + rand() * 0.3);
      const [u, v] = [Math.cos(a) * far * long, Math.sin(a) * far];
      return [
        x + u * Math.cos(lean) - v * Math.sin(lean),
        z + u * Math.sin(lean) + v * Math.cos(lean),
      ];
    });
  };
  const place = (): Point => {
    const d = near + 0.15 + rand() ** 1.25 * 5.6;
    return [spot.x + (rand() - 0.5) * 2 * Math.min(3.4, d * wide), spot.z - d];
  };

  const groups: { x: number; z: number; r: number }[] = [];
  for (let tries = 0; groups.length < plates && tries < plates * 500; tries++) {
    await rest();
    const [x, z] = place();
    const r = 0.1 + 0.27 * rand() ** 1.7;
    const f = ice.at(x, z);
    /* most lie off the shelf they came from, a few have drifted out */
    if (f > -r * 0.8 || (f < -r - 0.5 && rand() > 0.16)) continue;
    /* the word's reflection is left clear but for small ones */
    if (r > 0.13 && Math.abs(x - spot.x) < WORD_HALF * 0.85 && spot.z - z < WORD_AT) continue;
    if (groups.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + r + 0.22)) continue;
    let shards = [rim(x, z, r, 8 + Math.floor(rand() * 4))];
    const cuts = r > 0.2 ? 3 + Math.floor(rand() * 3) : Math.floor(rand() * 3);
    for (let c = 0; c < cuts; c++) {
      shards.sort((a, b) => middleOf(b).area - middleOf(a).area);
      const m = middleOf(shards[0]);
      const off = r * 0.16;
      shards = [
        ...crack(
          shards[0],
          [m.x + (rand() - 0.5) * off, m.y + (rand() - 0.5) * off],
          rand() * Math.PI
        ).filter((o) => o.length > 2),
        ...shards.slice(1),
      ];
    }
    const apart = 1.07 + rand() * 0.13;
    let laid = 0;
    for (const o of shards) {
      const m = middleOf(o);
      const turn = (rand() - 0.5) * 0.16;
      const [sx, sz] = [(m.x - x) * (apart - 1), (m.y - z) * (apart - 1)];
      const at = worn(o).map(([ax, ay]): Point => {
        const [u, v] = [(ax - m.x) * 0.97, (ay - m.y) * 0.97];
        return [
          m.x + sx + u * Math.cos(turn) - v * Math.sin(turn),
          m.y + sz + u * Math.sin(turn) + v * Math.cos(turn),
        ];
      });
      if (lay(at, 0)) laid++;
    }
    if (laid) groups.push({ x, z, r });
  }
  for (let tries = 0, laid = 0; groups.length && laid < crumbs && tries < crumbs * 60; tries++) {
    await rest();
    const g = groups[Math.floor(rand() * groups.length)];
    const a = rand() * Math.PI * 2;
    const d = g.r * (0.7 + 0.9 * rand());
    const r = 0.008 + 0.024 * rand() ** 2.4;
    const at = worn(rim(g.x + Math.cos(a) * d * 1.3, g.z + Math.sin(a) * d, r, 5));
    if (lay(at, 0.004)) laid++;
  }
  return out;
}
