/**
 * The content part of a figure's accessible description: what tells one graph,
 * chart, shape or solid apart from another drawn in the same frame (figure
 * answer choices, spec §2; WCAG 1.1.1). Builders append it to their summary.
 *
 * - planes: each line, ray and segment by its two points, each curve by points
 *   a reader can take off the grid, circles, arcs, polygons and shaded regions
 *   by their points, other points by coordinates. Never an equation: it is not
 *   printed in the picture, and it is often what the question asks for;
 * - charts: the value per category, the points or values up to 12, else a summary;
 * - shapes: vertex positions; solids: shape and dims.
 *
 * Kept as short as the content allows.
 */
import type { FigureSpec, Part, PlaneFrame } from "./spec";

type Pt = [number, number];
type Pair = [number, number];
type Series = Extract<Part, { kind: "series" }>;

/** Above this many points or values a chart's detail is a summary. */
export const MAX_LISTED = 12;

const num = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return String(Object.is(r, -0) ? 0 : r);
};
const coord = ([x, y]: Pt) => `(${num(x)}, ${num(y)})`;
const isPair = (v: number | Pair): v is Pair => Array.isArray(v);

/** Joins with commas and a final "and": "A, B and C". */
function list(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Point names from point labels (the exam's names), else none. */
function pointNames(spec: FigureSpec): Map<string, string> {
  const names = new Map<string, string>();
  const ids = new Set(spec.parts.filter((p) => p.kind === "point").map((p) => p.id));
  for (const l of spec.labels) if (ids.has(l.on) && !names.has(l.on)) names.set(l.on, l.text);
  return names;
}

/** How many points tell a curve apart. */
const CURVE_POINTS = 7;

/** At most `n` of the items, the first and the last among them, spread evenly. */
function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  return Array.from({ length: n }, (_, i) => items[Math.round((i * (items.length - 1)) / (n - 1))]);
}

/** The points of a drawn curve that stand on the grid (whole x, whole or half y), as a reader would take
 *  them; where there are fewer than three, its ends and its turns. */
function curvePoints(samples: readonly (readonly Pt[])[]): Pt[] {
  const onGrid: Pt[] = [];
  const marks: Pt[] = [];
  for (const piece of samples) {
    for (let i = 0; i < piece.length; i++) {
      const [x, y] = piece[i];
      const before = piece[i - 1];
      const after = piece[i + 1];
      if (!before || !after || (y - before[1]) * (after[1] - y) < 0) marks.push([x, y]);
      if (!after) continue;
      const whole = Math.ceil(x);
      if (whole >= after[0] && !(whole === after[0] && i === piece.length - 2)) continue;
      const at = y + ((after[1] - y) * (whole - x)) / (after[0] - x || 1);
      const half = Math.round(at * 2) / 2;
      if (Math.abs(at - half) < 0.01) onGrid.push([whole, half]);
    }
  }
  return spread(onGrid.length > 2 ? onGrid : marks, CURVE_POINTS);
}

/** Whether a graphed function is one straight line. */
function straight(samples: readonly (readonly Pt[])[]): boolean {
  const [piece] = samples;
  if (samples.length !== 1 || piece.length < 2) return false;
  const [[x0, y0], [x1, y1]] = [piece[0], piece[piece.length - 1]];
  const slack = Math.max(0.01, Math.abs(y1 - y0) * 0.002);
  return piece.every(([x, y]) => Math.abs(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) - y) < slack);
}

/** What a plane draws, in words: "the line through (0, 1) and (1, 3)". */
export function planeDetail(spec: FigureSpec): string[] {
  const points = new Map<string, Pt>();
  for (const p of spec.parts) if (p.kind === "point") points.set(p.id, [p.x, p.y]);
  const names = pointNames(spec);
  const at = (id: string) => {
    const name = names.get(id);
    const p = points.get(id)!;
    return name ? `${name} ${coord(p)}` : coord(p);
  };
  const used = new Set<string>();
  const out: string[] = [];
  const dashed = new Set(
    (spec.marks ?? []).flatMap((m) => (m.kind === "hidden_dashed" ? m.on : []))
  );
  for (const part of spec.parts) {
    if (part.kind === "line" || part.kind === "ray" || part.kind === "segment") {
      const a = points.get(part.from);
      const b = points.get(part.to);
      if (!a || !b) continue;
      used.add(part.from);
      used.add(part.to);
      if (part.kind === "line")
        out.push(
          `the ${dashed.has(part.id) ? "dashed line" : "line"} through ${at(part.from)} and ${at(part.to)}`
        );
      else if (part.kind === "ray") out.push(`a ray from ${at(part.from)} through ${at(part.to)}`);
      else out.push(`a segment from ${at(part.from)} to ${at(part.to)}`);
    } else if (part.kind === "function") {
      const points = curvePoints(part.samples ?? []);
      const shape = straight(part.samples ?? []) ? "line" : "curve";
      const through = shape === "line" ? spread(points, 2) : points;
      out.push(
        `a ${dashed.has(part.id) ? "dashed " : ""}${shape}` +
          (through.length ? ` through ${list(through.map(coord))}` : "")
      );
    } else if (part.kind === "circle") {
      if (!points.has(part.center) || (part.through && !points.has(part.through))) continue;
      used.add(part.center);
      if (part.through) used.add(part.through);
      const size = part.through
        ? `through ${at(part.through)}`
        : `and radius ${num(part.radius ?? 0)}`;
      out.push(`a circle with center ${at(part.center)} ${size}`);
    } else if (part.kind === "arc") {
      if (![part.center, part.from, part.to].every((id) => points.has(id))) continue;
      [part.center, part.from, part.to].forEach((id) => used.add(id));
      out.push(`an arc centered at ${at(part.center)} from ${at(part.from)} to ${at(part.to)}`);
    } else if (part.kind === "polygon") {
      if (!part.points.every((id) => points.has(id))) continue;
      part.points.forEach((id) => used.add(id));
      out.push(`a polygon with vertices ${list(part.points.map(at))}`);
    } else if (part.kind === "region") {
      const corners = part.samples?.[0] ?? [];
      const mean = (k: 0 | 1) => corners.reduce((sum, c) => sum + c[k], 0) / corners.length;
      out.push(
        corners.length > 8 // a curved edge
          ? `a shaded region around ${coord([mean(0), mean(1)])}`
          : corners.length > 2
            ? `a shaded region with corners ${list(corners.map(coord))}`
            : "a shaded region"
      );
    }
  }
  const loose = [...points.keys()].filter((id) => !used.has(id));
  if (loose.length)
    out.push(`${loose.length === 1 ? "the point" : "the points"} ${list(loose.map(at))}`);
  return out;
}

const range = (vs: number[]) => `${num(Math.min(...vs))} to ${num(Math.max(...vs))}`;

/** A chart's data in words, by its own kind. */
export function chartDetail(
  type: string,
  frame: PlaneFrame,
  series: Series[],
  names: Map<string, string>
): string {
  const parts = series.map((s) => {
    const name = names.get(s.id);
    // A lone series needs no name, except a box plot row.
    const lead = name && (series.length > 1 || type === "box_plot") ? `${name}: ` : "";
    return lead + seriesDetail(type, frame, s);
  });
  return parts.filter(Boolean).join("; ");
}

function seriesDetail(type: string, frame: PlaneFrame, s: Series): string {
  const v = s.values;
  const kind = s.seriesKind ?? type;
  if (kind === "bar") {
    const at = v.map((x, i) => (isPair(x) ? x : ([i, x] as Pair)));
    return at
      .map(([i, value]) => `${frame.categories?.[i]?.trim() || `bar ${i + 1}`} ${num(value)}`)
      .join(", ");
  }
  if (kind === "box_plot") {
    const q = v.filter((x): x is number => !isPair(x));
    if (q.length !== 5) return "";
    return `minimum ${num(q[0])}, first quartile ${num(q[1])}, median ${num(q[2])}, third quartile ${num(q[3])}, maximum ${num(q[4])}`;
  }
  if (kind === "histogram") {
    const bins = v.filter(isPair).sort((a, b) => a[0] - b[0]);
    if (bins.length > MAX_LISTED) return `${bins.length} bins from ${range(bins.map((b) => b[0]))}`;
    const gaps = bins.slice(1).map((b, i) => b[0] - bins[i][0]);
    const width = gaps.length ? Math.min(...gaps) : (frame.step ?? 1);
    return bins.map(([l, c]) => `${num(l)} to ${num(l + width)}: ${num(c)}`).join(", ");
  }
  if (kind === "dot_plot") {
    const xs = v.filter((x): x is number => !isPair(x)).sort((a, b) => a - b);
    if (xs.length > MAX_LISTED) return `${xs.length} values from ${range(xs)}`;
    return `values ${xs.map(num).join(", ")}`;
  }
  // line and scatter: [x, y] points.
  const pts = v.filter(isPair);
  if (pts.length > MAX_LISTED) {
    return `${pts.length} points with x from ${range(pts.map((p) => p[0]))} and y from ${range(pts.map((p) => p[1]))}`;
  }
  return `points ${pts.map((p) => coord(p)).join(", ")}`;
}

/** A shape's vertices: "A at (0, 0), B at (6, 0) and C at (0, 4)". */
export function geometryDetail(spec: FigureSpec): string {
  const names = pointNames(spec);
  const pts = spec.parts.filter((p): p is Extract<Part, { kind: "point" }> => p.kind === "point");
  return list(pts.map((p) => `${names.get(p.id) ?? p.id} at ${coord([p.x, p.y])}`));
}

/** A solid's dims: "radius 2 and height 5". */
export function solidDetail(spec: FigureSpec): string {
  const solid = spec.parts.find((p): p is Extract<Part, { kind: "solid" }> => p.kind === "solid");
  if (!solid) return "";
  const words = (d: string) => d.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);
  return list(Object.entries(solid.dims).map(([d, v]) => `${words(d)} ${num(v)}`));
}
