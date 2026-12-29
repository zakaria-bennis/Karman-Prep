// What every hat is built from: a crown turned as on a lathe, and a brim that passes behind the head and before it. All of
// it is measured round the hat's own foot (up is negative, the crown of a head is about 20 wide) and `placing` sets it on.
import type { OnHead } from "./kinds";
import { RAD, depth, facet, facing, flat, line, type Tones, type V3 } from "./solid";

export type Put = (p: V3) => V3;
/** Once round the hat: a point for each angle, 0 to its left on our right, a quarter turn is its front. */
export type Loop = (a: number) => V3;
type Piece = { z: number; svg: string };

export const placing = ({ turn, fit: { hat: fit } }: OnHead): Put => {
  const tip = fit.tip * RAD,
    side = fit.lean * RAD,
    [hx, hy, hz] = fit.at;
  return ([x0, y0, z0]) => {
    const [x, y, z] = [x0 * fit.wide, y0 * fit.wide, z0 * fit.wide];
    const y1 = y * Math.cos(tip) + z * Math.sin(tip),
      z1 = z * Math.cos(tip) - y * Math.sin(tip);
    return turn([
      hx + x * Math.cos(side) - y1 * Math.sin(side),
      hy + x * Math.sin(side) + y1 * Math.cos(side),
      hz + z1,
    ]);
  };
};
/** A level ring, `h` up, `rx` to the sides and `rz` to the front. */
export const ring =
  (h: number, rx: number, rz = rx * 0.9): Loop =>
  (a) => [Math.cos(a) * rx, -h, Math.sin(a) * rz];

const once = (put: Put, loop: Loop, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => put(loop(((i + 0.5) / count) * Math.PI * 2)));
const paint = (list: Piece[]) =>
  [...list]
    .sort((a, b) => a.z - b.z)
    .map((p) => p.svg)
    .join("");

/** The crown: from loop to loop upward, each step with its tones (or with tones for each facet round), closed at `top`. */
export function crown(
  put: Put,
  loops: readonly Loop[],
  tones: readonly (Tones | ((i: number) => Tones))[],
  top?: { at: V3; tones: Tones },
  count = 16
): string {
  const rows = loops.map((l) => once(put, l, count)),
    list: Piece[] = [];
  for (let k = 0; k < rows.length - 1; k++)
    for (let i = 0; i < count; i++) {
      const q = [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]],
        t = tones[k];
      if (facing(q) >= 0)
        list.push({ z: depth(q) + k * 0.01, svg: facet(q, typeof t === "function" ? t(i) : t) });
    }
  if (top) {
    const last = rows[rows.length - 1],
      at = put(top.at);
    for (let i = 0; i < count; i++) {
      const q = [last[i], last[i + 1], at];
      if (facing(q) >= 0) list.push({ z: depth(q) + 0.5, svg: facet(q, top.tones) });
    }
  }
  return paint(list);
}

/** The brim, from loop to loop outward: `back` goes behind the head, `front` before it with the brim's edge along it.
 *  `lid` is what we see of the far side from above: it covers the top of the head (`id`skull), and is drawn first of all. */
export function brim(
  put: Put,
  loops: readonly Loop[],
  above: Tones | ((i: number) => Tones),
  below: Tones,
  edge: string,
  thick = 1.5,
  count = 26
): { back: string; front: string; lid: (id: string) => string } {
  const rows = loops.map((l) => once(put, l, count)),
    middle = put([0, 0, 0])[2],
    // whether we look down on the hat: from below, none of its far side can be over the head
    fromBelow = facing([put([9, 0, 0]), put([-9, 0, 0]), put([0, 0, -9])]) < 0;
  const back: Piece[] = [],
    front: Piece[] = [],
    lid: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const near = (rows[0][i][2] + rows[0][i + 1][2]) / 2 > middle,
      side = near ? front : back,
      own = typeof above === "function" ? above(i) : above;
    for (let k = 0; k < rows.length - 1; k++) {
      const q = [rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]];
      const seen = facing(q) < 0,
        piece = { z: depth(q), svg: facet(q, seen ? own : below) };
      side.push(piece);
      if (seen && !near && !fromBelow) lid.push(piece);
    }
    const last = rows[rows.length - 1],
      rim = [last[i], last[i + 1]];
    side.push({
      z: depth(rim) + 0.6,
      svg: `<path d="${line(rim)}" fill="none" stroke="${edge}" stroke-width="${thick}" stroke-linecap="round"/>`,
    });
  }
  const over = paint(lid);
  return {
    back: paint(back),
    front: paint(front),
    lid: (id) => (over ? `<g clip-path="url(#${id}skull)">${over}</g>` : ""),
  };
}

/** The shadow a brim lays on the head: under its near side, deepest in the middle. `reach`: how far out it starts. */
export function under(put: Put, reach: number, drop = 5, opacity = 0.34): string {
  const N = 16,
    edge = Array.from({ length: N + 1 }, (_, i) => {
      const a = (i / N) * Math.PI;
      return put([Math.cos(a) * reach, 0.6, Math.sin(a) * reach * 0.86]);
    });
  const low = edge.map((p, i): V3 => {
    const k = Math.sin((i / N) * Math.PI);
    return [p[0] * (1 - 0.06 * (1 - k)) + 0.8 * k, p[1] + 0.4 + drop * Math.sqrt(k), p[2]];
  });
  return flat(
    [...low, ...edge.map((p): V3 => [p[0], p[1] - 3, p[2]]).reverse()],
    "#2a160a",
    `opacity="${opacity}"`
  );
}

/** A line sewn or painted round a hat, where the side it is on faces us. */
export function seam(put: Put, loop: Loop, color: string, width: number, more = ""): string {
  const N = 48,
    wide = loop(0)[0],
    deep = loop(Math.PI / 2)[2],
    middle = put([0, 0, 0])[2],
    runs: V3[][] = [];
  let open = false;
  for (let i = 0; i <= N; i++) {
    const at = loop(((i / N) * 2 - 0.5) * Math.PI),
      [x, z] = [at[0] / wide ** 2, at[2] / deep ** 2],
      far = Math.hypot(x, z);
    // it ends a little before the edge, where its own width would stand out past the hat
    if (put([x / far, 0, z / far])[2] - middle < 0.16) open = false;
    else {
      if (!open) runs.push([]);
      open = true;
      runs[runs.length - 1].push(put(at));
    }
  }
  return runs
    .filter((r) => r.length > 1)
    .map(
      (r) =>
        `<path d="${line(r)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
    )
    .join("");
}
