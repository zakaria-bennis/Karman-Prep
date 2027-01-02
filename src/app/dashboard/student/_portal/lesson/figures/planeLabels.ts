// Where the labels go on a graph (PlaneFig.tsx). Each one looks for a clear spot beside its own line or
// point: off every line, dot, axis number and other label, and inside the picture. Points are placed
// first, since they have the fewest places to go; a line can carry its label anywhere along it.
import type { Box, P } from "./geometryParts";

export interface PlaneLabel {
  /** Its place in the drawing's order, so labels come back matched to their items. */
  k: number;
  text: string;
  /** A dot: the label sits around it. */
  dot?: P;
  /** A line or a curve, as points along it: the label sits beside one of them. */
  along?: P[];
}

export interface Placed {
  k: number;
  /** The middle of the words. */
  at: P;
  /** No clear spot was left: a line or an axis number runs through the words. */
  crossed: boolean;
}

export interface Busy {
  /** Every line and curve in the picture, as points along it. */
  strokes: { k: number; ps: P[] }[];
  dots: P[];
  /** The axis numbers and names, and the axes. */
  words: Box[];
  axes: { x: number; y: number };
  /** The picture's edges. */
  edge: Box;
}

/** What one line through the words costs at the least (costOf below). */
const CROSSED = 75;
const SIZE = 14;
const HALF_H = SIZE * 0.42;
const NARROW = /[ ,.:;()'|\-−/1iIjlt]/;

/** Half of a label's width, letter by letter (Hanken Grotesk at 700). */
export const halfOf = (text: string) =>
  [...text].reduce((w, c) => w + (NARROW.test(c) ? 0.36 : 0.62), 0) * SIZE * 0.5;

const boxAt = ([x, y]: P, hw: number, pad = 0): Box => [
  x - hw - pad,
  y - HALF_H - pad,
  x + hw + pad,
  y + HALF_H + pad,
];
const shared = (a: Box, b: Box) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
  Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const holds = (b: Box, [x, y]: P) => x > b[0] && x < b[2] && y > b[1] && y < b[3];

/** Right, left, above, below, and the four corners, as far out as the words need. */
const around = ([x, y]: P, hw: number, gap: number): P[] => {
  const [dx, dy] = [hw + gap, HALF_H + gap];
  return [
    [x + dx, y - dy],
    [x - dx, y - dy],
    [x + dx, y + dy],
    [x - dx, y + dy],
    [x + dx + 2, y],
    [x - dx - 2, y],
    [x, y - dy - 2],
    [x, y + dy + 2],
  ];
};

function costOf(at: P, hw: number, own: PlaneLabel, busy: Busy, placed: Box[]): number {
  const box = boxAt(at, hw);
  const roomy = boxAt(at, hw, 2);
  const { edge, axes } = busy;
  let cost = 0;
  if (box[0] < edge[0] || box[2] > edge[2] || box[1] < edge[1] || box[3] > edge[3]) cost += 4000;
  for (const b of placed) cost += shared(roomy, b) * 12;
  for (const b of busy.words) cost += shared(roomy, b) * 5;
  for (const d of busy.dots) cost += shared(roomy, [d[0] - 6, d[1] - 6, d[0] + 6, d[1] + 6]) * 8;
  for (const s of busy.strokes) {
    const inside = s.ps.filter((p) => holds(roomy, p)).length;
    cost += inside * (s.k === own.k ? 14 : 18);
  }
  // an axis through the words is worse than a grid line, better than a curve
  if (axes.x > box[0] && axes.x < box[2]) cost += 60;
  if (axes.y > box[1] && axes.y < box[3]) cost += 120;
  // another line closer to the words than their own would claim them
  if (own.along) {
    const near = (ps: P[]) => Math.min(...ps.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1])));
    const mine = near(own.along);
    for (const s of busy.strokes) if (s.k !== own.k && near(s.ps) < mine + 6) cost += 90;
  }
  return cost;
}

/** A line with a point at least every few pixels: a straight one is two points, and a steep curve has few, so the
 *  words lay across them without touching any. */
const dense = (ps: P[]): P[] =>
  ps.flatMap((p, i) => {
    const next = ps[i + 1];
    if (!next) return [p];
    const n = Math.max(1, Math.ceil(Math.hypot(next[0] - p[0], next[1] - p[1]) / 3));
    return Array.from({ length: n }, (_, j): P => {
      const t = j / n;
      return [p[0] + (next[0] - p[0]) * t, p[1] + (next[1] - p[1]) * t];
    });
  });

export function placeLabels(labels: PlaneLabel[], drawn: Busy): Placed[] {
  const busy = { ...drawn, strokes: drawn.strokes.map((s) => ({ ...s, ps: dense(s.ps) })) };
  const placed: Box[] = [];
  const out: Placed[] = [];
  const first = [...labels].sort((a, b) => Number(!a.dot) - Number(!b.dot) || a.k - b.k);
  for (const l of first) {
    const hw = halfOf(l.text);
    const spots = l.dot
      ? [...around(l.dot, hw, 7), ...around(l.dot, hw, 5)]
      : // from the far end of the line back to its start: the end is where the eye leaves it
        [...(l.along ?? [])].reverse().flatMap((p) => around(p, hw, 4));
    let best: P | null = null;
    let least = Infinity;
    spots.forEach((at, i) => {
      const cost = costOf(at, hw, l, busy, placed) + i * (l.dot ? 1 : 0.05);
      if (cost < least) [best, least] = [at, cost];
    });
    if (!best) continue;
    placed.push(boxAt(best, hw, 1));
    out.push({ k: l.k, at: best, crossed: least > CROSSED });
  }
  return out;
}
