/**
 * A figure marked "not drawn to scale" is laid out to be read, not measured (founder,
 * 2026-12-09: a 3 and a 21 on one line drawn true to their numbers crushed the small triangle
 * at the tip, and its point, side label and right-angle mark piled on each other: "you don't
 * have to make this to scale... the vertical line of BC can be set deeper in the actual
 * triangle to make things look comfortable").
 *
 * relayoutNotToScale moves points so that no gap between two neighboring points on a line is
 * shorter than MIN_GAP of that line:
 * - A "line" is every segment, ray, line and polygon side that lies on one straight line,
 *   with all the points on it, in order. Its two end points never move.
 * - An inside point on a crowded line slides along it, the gaps redistributed (short gaps
 *   raised to the minimum, the others shortened in proportion), so the order stays.
 * - A segment from a moved point to a point inside another line keeps its direction: the far
 *   point moves to where that direction meets its line. So a perpendicular stays one, and a
 *   right angle at the moved point stays right.
 * - A segment from a moved point to any other point is left to turn (not to scale).
 *
 * The result is kept only when every right angle is still right, every line still straight
 * and in its order, every polygon and angle still turns the same way, and the tightest gap
 * grew; otherwise the spec comes back unchanged. Figures with circles, arcs, sectors,
 * dimensions or free texts, whose layout ties to more than points, are left as they are.
 */
import { add, cornersOf, cross, dot, len, mul, sub, unit, type Corner, type Pt } from "./marks";
import type { FigureSpec, Part } from "./spec";

/** The least gap between neighbors on a line, as a share of the line (lowered for many gaps). */
export const MIN_GAP = 0.3;
/** All the minimum gaps of one line together take at most this share of it. */
const MAX_TOTAL = 0.8;
/** Points this close to a line (share of the figure's larger side) count as on it. */
const ON_LINE = 0.005;
const RIGHT_DEG = 0.5;

const SIMPLE = new Set(["point", "segment", "ray", "line", "polygon", "angle"]);

type Line = { ids: string[]; a: Pt; d: Pt };

function edgesOf(spec: FigureSpec): [string, string][] {
  const out: [string, string][] = [];
  for (const p of spec.parts) {
    if (p.kind === "segment" || p.kind === "ray" || p.kind === "line") out.push([p.from, p.to]);
    else if (p.kind === "polygon")
      p.points.forEach((id, i) => out.push([id, p.points[(i + 1) % p.points.length]]));
  }
  return out;
}

/** Every straight line of the figure with the points on it, ordered along it. */
export function linesOf(spec: FigureSpec, points: Map<string, Pt>): Line[] {
  const all = [...points.values()];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const tol = ON_LINE * size;
  const lines: Line[] = [];
  for (const [i, j] of edgesOf(spec)) {
    const a = points.get(i);
    const b = points.get(j);
    if (!a || !b || len(sub(b, a)) <= tol) continue;
    const d = unit(sub(b, a));
    const on = (p: Pt) => Math.abs(cross(d, sub(p, a))) <= tol;
    const known = lines.find((l) => l.ids.includes(i) && l.ids.includes(j));
    if (known) continue;
    const merged = lines.find((l) => on(points.get(l.ids[0])!) && on(points.get(l.ids[1])!));
    const ids = new Set(merged ? [...merged.ids, i, j] : [i, j]);
    if (merged) lines.splice(lines.indexOf(merged), 1);
    lines.push({ ids: [...ids], a, d });
  }
  // Only points joined to the line by an edge of it count, plus points declared on one of its parts.
  const declared = new Map<string, string[]>();
  for (const p of spec.parts) if (p.kind === "point" && p.on) declared.set(p.id, p.on);
  const parts = new Map(spec.parts.map((p) => [p.id, p]));
  for (const l of lines) {
    for (const [id, on] of declared) {
      if (l.ids.includes(id)) continue;
      const hit = on.some((pid) => {
        const q = parts.get(pid);
        return (
          q &&
          (q.kind === "segment" || q.kind === "line" || q.kind === "ray") &&
          l.ids.includes(q.from) &&
          l.ids.includes(q.to)
        );
      });
      if (hit) l.ids.push(id);
    }
    l.ids.sort((p, q) => dot(sub(points.get(p)!, l.a), l.d) - dot(sub(points.get(q)!, l.a), l.d));
  }
  return lines;
}

const param = (l: Line, p: Pt) => dot(sub(p, l.a), l.d);

/** The tightest gap of a line as a share of its length, and the share it should have. */
function tightness(l: Line, points: Map<string, Pt>) {
  const t = l.ids.map((id) => param(l, points.get(id)!));
  const total = t[t.length - 1] - t[0];
  const gaps = t.slice(1).map((v, i) => v - t[i]);
  const want = Math.min(MIN_GAP, MAX_TOTAL / gaps.length);
  return { t, total, gaps, want, worst: total > 0 ? Math.min(...gaps) / total : 1 };
}

const deg = (u: Pt, v: Pt) =>
  (Math.acos(Math.max(-1, Math.min(1, dot(unit(u), unit(v))))) * 180) / Math.PI;

function turns(spec: FigureSpec, points: Map<string, Pt>): number[] {
  const out: number[] = [];
  for (const p of spec.parts) {
    if (p.kind === "polygon") {
      const pts = p.points.map((id) => points.get(id)!);
      let a = 0;
      pts.forEach((q, i) => (a += cross(q, pts[(i + 1) % pts.length])));
      out.push(Math.sign(a));
    } else if (p.kind === "angle") {
      const v = points.get(p.vertex)!;
      out.push(Math.sign(cross(sub(points.get(p.from)!, v), sub(points.get(p.to)!, v))));
    }
  }
  return out;
}

function stillSound(spec: FigureSpec, before: Map<string, Pt>, after: Map<string, Pt>): boolean {
  const parts = new Map<string, Part>(spec.parts.map((p) => [p.id, p]));
  for (const m of spec.marks) {
    if (m.kind !== "right_angle") continue;
    for (const c of cornersOf(m, parts)) {
      const angle = (pts: Map<string, Pt>) => {
        const v = pts.get(c.vertex)!;
        return deg(sub(pts.get(c.from)!, v), sub(pts.get(c.to)!, v));
      };
      if (Math.abs(angle(after) - 90) > Math.max(RIGHT_DEG, Math.abs(angle(before) - 90))) {
        return false;
      }
    }
  }
  const was = linesOf(spec, before);
  for (const l of was) {
    const a = after.get(l.ids[0])!;
    const b = after.get(l.ids[l.ids.length - 1])!;
    const d = unit(sub(b, a));
    const size = len(sub(b, a));
    let last = -Infinity;
    for (const id of l.ids) {
      const p = after.get(id)!;
      if (Math.abs(cross(d, sub(p, a))) > ON_LINE * size + 1e-9) return false;
      const t = dot(sub(p, a), d);
      if (t <= last) return false;
      last = t;
    }
  }
  // Equal sides stay equal and parallels parallel, as near as they were.
  const ends = (id: string, pts: Map<string, Pt>) => {
    const q = parts.get(id);
    return q && (q.kind === "segment" || q.kind === "ray" || q.kind === "line")
      ? sub(pts.get(q.to)!, pts.get(q.from)!)
      : null;
  };
  for (const m of spec.marks) {
    if (m.kind !== "equal_ticks" && m.kind !== "parallel") continue;
    const spread = (pts: Map<string, Pt>) => {
      const vs = m.on.map((id) => ends(id, pts)).filter((v): v is Pt => !!v);
      if (vs.length < 2) return 0;
      if (m.kind === "equal_ticks") {
        const ls = vs.map(len);
        return (Math.max(...ls) - Math.min(...ls)) / Math.max(...ls);
      }
      return Math.max(...vs.slice(1).map((v) => Math.abs(cross(unit(vs[0]), unit(v)))));
    };
    if (spread(after) > Math.max(0.01, spread(before) + 1e-6)) return false;
  }
  const t0 = turns(spec, before);
  const t1 = turns(spec, after);
  return t0.every((s, i) => s === t1[i]);
}

/** The worst gap share over every line with an inside point (1 when there is none). */
export function tightestGap(spec: FigureSpec): number {
  const points = pointMap(spec);
  if (points.size < 3) return 1;
  const shares = linesOf(spec, points)
    .filter((l) => l.ids.length > 2)
    .map((l) => tightness(l, points).worst);
  return Math.min(1, ...shares);
}

function pointMap(spec: FigureSpec): Map<string, Pt> {
  const m = new Map<string, Pt>();
  for (const p of spec.parts) if (p.kind === "point") m.set(p.id, [p.x, p.y]);
  return m;
}

/** One step that makes a marked right angle at `c` nearer 90 degrees, moving all three points. */
function squareCorner(c: Corner, pts: Map<string, Pt>) {
  const v = pts.get(c.vertex)!;
  const a = sub(pts.get(c.from)!, v);
  const b = sub(pts.get(c.to)!, v);
  const err = dot(a, b);
  const sum = add(a, b);
  const norm = dot(a, a) + dot(b, b) + dot(sum, sum);
  if (norm < 1e-12) return;
  const k = err / norm;
  pts.set(c.from, sub(pts.get(c.from)!, mul(b, k)));
  pts.set(c.to, sub(pts.get(c.to)!, mul(a, k)));
  pts.set(c.vertex, add(v, mul(sum, k)));
}

/** One step that spreads a line's crowded neighbors and puts its inside points back on it. */
function spreadLine(ids: string[], pts: Map<string, Pt>) {
  const a = pts.get(ids[0])!;
  const b = pts.get(ids[ids.length - 1])!;
  const d = unit(sub(b, a));
  const total = len(sub(b, a));
  const want = Math.min(MIN_GAP, MAX_TOTAL / (ids.length - 1)) * total;
  for (let i = 0; i + 1 < ids.length; i++) {
    const p = pts.get(ids[i])!;
    const q = pts.get(ids[i + 1])!;
    const short = want - dot(sub(q, p), d);
    if (short <= 0) continue;
    const first = i === 0;
    const last = i + 1 === ids.length - 1;
    const [mp, mq] = first ? [0, short] : last ? [short, 0] : [short / 2, short / 2];
    pts.set(ids[i], sub(p, mul(d, mp)));
    pts.set(ids[i + 1], add(q, mul(d, mq)));
  }
  for (const id of ids.slice(1, -1)) {
    const p = pts.get(id)!;
    pts.set(id, add(a, mul(d, dot(sub(p, a), d))));
  }
}

const STEPS = 600;

/** The spec with its crowded lines spread out (see the file comment), or the spec unchanged. */
export function relayoutNotToScale(spec: FigureSpec): FigureSpec {
  if (!spec.notToScale || spec.type !== "geometry2d") return spec;
  if (spec.parts.some((p) => !SIMPLE.has(p.kind))) return spec;
  const before = pointMap(spec);
  if (before.size < 3) return spec;
  const lines = linesOf(spec, before).filter((l) => l.ids.length > 2);
  if (!lines.some((l) => tightness(l, before).worst < tightness(l, before).want - 1e-9)) {
    return spec;
  }
  const parts = new Map<string, Part>(spec.parts.map((p) => [p.id, p]));
  const corners = spec.marks
    .filter((m) => m.kind === "right_angle")
    .flatMap((m) => cornersOf(m, parts));
  const points = new Map(before);
  for (let step = 0; step < STEPS; step++) {
    for (const l of lines) spreadLine(l.ids, points);
    for (const c of corners) squareCorner(c, points);
  }
  if (!stillSound(spec, before, points)) return spec;
  const next: FigureSpec = {
    ...spec,
    parts: spec.parts.map((p) => {
      if (p.kind !== "point") return p;
      const [x, y] = points.get(p.id)!;
      return x === p.x && y === p.y ? p : { ...p, x, y };
    }),
  };
  return tightestGap(next) > tightestGap(spec) ? next : spec;
}
