// Rough shapes made true, only when a student draws one and holds still (as Notability does).
import { box, dist, pathLen, resample, type Box, type Pt } from "./geometry";

export type Shape =
  | { type: "line"; pts: Pt[] }
  | { type: "poly"; closed: boolean; pts: Pt[] }
  | { type: "circle"; c: Pt; r: number }
  | { type: "oval"; c: Pt; rx: number; ry: number }
  | { type: "angle"; v: Pt; a: Pt; b: Pt; square: boolean; r: number };
type Side = [Pt, Pt];
/** A point, and whether it was caught by something already drawn. */
type Held = Pt & { held?: boolean };

/** A shape moved and scaled, between the page's pixels and what its stroke is kept against. */
export function mapShape(s: Shape, move: (p: Pt) => Pt, scale: number): Shape {
  switch (s.type) {
    case "line":
    case "poly":
      return { ...s, pts: s.pts.map(move) };
    case "circle":
      return { ...s, c: move(s.c), r: s.r * scale };
    case "oval":
      return { ...s, c: move(s.c), rx: s.rx * scale, ry: s.ry * scale };
    case "angle":
      return { ...s, v: move(s.v), a: move(s.a), b: move(s.b), r: s.r * scale };
  }
}
/** The corners something else can be drawn to. */
const cornersOf = (s: Shape): Pt[] => ("pts" in s ? s.pts : []);

const angleAt = (a: Pt, v: Pt, b: Pt) => {
  const d = Math.atan2(a.y - v.y, a.x - v.x) - Math.atan2(b.y - v.y, b.x - v.x);
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * (180 / Math.PI);
};
const segs = (sh: Shape): Side[] =>
  sh.type === "line"
    ? [[sh.pts[0], sh.pts[1]]]
    : sh.type === "poly"
      ? sh.pts
          .slice(0, sh.closed ? undefined : -1)
          .map((p, i) => [p, sh.pts[(i + 1) % sh.pts.length]])
      : [];
export const onSeg = (p: Pt, [a, b]: Side): Pt => {
  const L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L2));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
};

/** The nearest thing worth meeting: a corner, a center, then a side. */
function snap(p: Pt, shapes: Shape[], r = 16): Held {
  let best: Pt | null = null,
    d = r;
  for (const s of shapes)
    for (const v of s.type === "circle" ? [s.c] : cornersOf(s))
      if (dist(p, v) < d) {
        d = dist(p, v);
        best = v;
      }
  if (best) return { ...best, held: true };
  d = r * 0.8;
  for (const s of shapes) {
    for (const sg of segs(s)) {
      const q = onSeg(p, sg);
      if (dist(p, q) < d) {
        d = dist(p, q);
        best = q;
      }
    }
    if (s.type === "circle") {
      const L = dist(p, s.c) || 1,
        q = { x: s.c.x + ((p.x - s.c.x) * s.r) / L, y: s.c.y + ((p.y - s.c.y) * s.r) / L };
      if (dist(p, q) < d) {
        d = dist(p, q);
        best = q;
      }
    }
  }
  return best ? { ...best, held: true } : p;
}
/** A line turned to level, upright, or alongside or square to one already there, when it nearly is. */
function settle(a: Pt, b: Pt, shapes: Shape[]): Held {
  const L = dist(a, b),
    at = Math.atan2(b.y - a.y, b.x - a.x);
  const ways = [0, Math.PI / 2, Math.PI, -Math.PI / 2].map((w) => [w, 0.12]);
  for (const s of shapes)
    for (const [p, q] of segs(s)) {
      const w = Math.atan2(q.y - p.y, q.x - p.x);
      for (let k = 0; k < 4; k++) ways.push([w + (k * Math.PI) / 2, 0.08]);
    }
  let best = at,
    off = 1;
  for (const [w, tol] of ways) {
    const d = Math.abs(Math.atan2(Math.sin(w - at), Math.cos(w - at)));
    if (d < tol && d / tol < off) {
      off = d / tol;
      best = w;
    }
  }
  return { x: a.x + Math.cos(best) * L, y: a.y + Math.sin(best) * L };
}

/** Where a rough loop really closes: the ends of a hand's loop cross, or stop short. */
function loopOf(p: Pt[], diag: number): Pt[] | null {
  const n = p.length,
    part = Math.floor(n * 0.22);
  let best = Infinity,
    from = 0,
    to = n - 1;
  for (let i = 0; i <= part; i++)
    for (let j = n - 1 - part; j < n; j++) {
      // a little dearer the more is cut away, so nothing is cut without a reason
      const d = dist(p[i], p[j]) + 0.12 * diag * ((i + n - 1 - j) / part);
      if (d < best) {
        best = d;
        from = i;
        to = j;
      }
    }
  return dist(p[from], p[to]) < 0.28 * diag ? p.slice(from, to + 1) : null;
}
/** The best `k` corners for a line of points, and how far it strays from them (root mean square). */
function bestCorners(p: Pt[], k: number, loop: boolean): { pts: Pt[]; off: number } {
  const n = p.length;
  const at = (i: number) => p[i % n];
  const cost = new Map<number, number>();
  /** What leaving out everything between two points costs. */
  const between = (i: number, j: number) => {
    const key = i * 1000 + j;
    let c = cost.get(key);
    if (c === undefined) {
      const [a, b] = [at(i), at(j)];
      const L = dist(a, b);
      c = 0;
      for (let m = i + 1; m < j; m++) {
        const q = at(m);
        const d =
          L < 1e-6
            ? dist(q, a)
            : ((b.y - a.y) * q.x - (b.x - a.x) * q.y + b.x * a.y - b.y * a.x) / L;
        c += d * d;
      }
      cost.set(key, c);
    }
    return c;
  };
  let best = Infinity,
    corners: number[] = [];
  const last = loop ? n : n - 1;
  const sides = loop ? k : k - 1;
  for (let s = 0; s < (loop ? Math.ceil(n / 2) : 1); s++) {
    // sum[j]: the least cost of reaching point s + j in so many sides
    let sum = Array.from({ length: last + 1 }, (_, j) => (j ? between(s, s + j) : Infinity));
    const back: number[][] = [];
    for (let side = 2; side <= sides; side++) {
      const next = new Array<number>(last + 1).fill(Infinity),
        came = new Array<number>(last + 1).fill(0);
      for (let j = side; j <= last; j++)
        for (let i = side - 1; i < j; i++) {
          const c = sum[i] + between(s + i, s + j);
          if (c < next[j]) {
            next[j] = c;
            came[j] = i;
          }
        }
      back.push(came);
      sum = next;
    }
    if (sum[last] < best) {
      best = sum[last];
      corners = [last];
      for (const came of [...back].reverse()) corners.unshift(came[corners[0]]);
      corners = [0, ...corners].map((c) => c + s);
    }
  }
  if (loop) corners.pop();
  return { pts: corners.map(at), off: Math.sqrt(best / n) };
}
/** Corners that all turn the same way, each a real turn: a star or a crossed loop is no such shape. */
function bulges(c: Pt[]): boolean {
  const turns = c.map((v, i) => {
    const [a, b] = [c.at(i - 1)!, c[(i + 1) % c.length]];
    const d = Math.atan2(b.y - v.y, b.x - v.x) - Math.atan2(v.y - a.y, v.x - a.x);
    return Math.atan2(Math.sin(d), Math.cos(d));
  });
  return turns.every((t) => Math.abs(t) > 0.52 && Math.sign(t) === Math.sign(turns[0]));
}
/** How far a loop strays from the oval that fills its box. */
function ovalOff(p: Pt[], b: Box): number {
  const [rx, ry] = [b.w / 2 || 1, b.h / 2 || 1];
  const r = p.map((q) => {
    const m = Math.hypot((q.x - b.cx) / rx, (q.y - b.cy) / ry);
    return (m - 0.98) * (Math.hypot(q.x - b.cx, q.y - b.cy) / (m || 1));
  });
  return Math.sqrt(r.reduce((n, x) => n + x * x, 0) / r.length);
}

/** The shape a stroke was meant to be, for a student who drew it and held still. Null when it is none:
 *  the drawing then stays as it is. */
export function shapeOf(raw: Pt[], shapes: Shape[]): Shape | null {
  const b = box([raw]),
    diag = Math.hypot(b.w, b.h);
  const mark = angleMark(raw, b, diag, shapes);
  if (mark) return mark;
  if (diag < 18) return null;
  const p = resample(raw, 64);
  if (dist(p[0], p[63]) / pathLen(p) > 0.9) {
    const a = snap(p[0], shapes),
      z = snap(p[63], shapes);
    if (z.held && a.held) return { type: "line", pts: [clean(a), clean(z)] };
    if (z.held) return { type: "line", pts: [clean(settle(z, a, shapes)), clean(z)] };
    return { type: "line", pts: [clean(a), clean(settle(a, z, shapes))] };
  }
  const loop = loopOf(p, diag);
  if (loop) {
    const q = resample([...loop, loop[0]], 41).slice(0, 40),
      lb = box([q]);
    // The limits come from 2,000 real drawings (Google's "Quick, Draw!", CC BY 4.0): people's sides
    // bow and their corners are round, so a triangle is taken before anything with more corners.
    const oval = ovalOff(q, lb) / diag;
    const fit = (k: number, limit: number) => {
      const f = bestCorners(q, k, true);
      const off = f.off / diag;
      return off < limit && bulges(f.pts) ? { pts: f.pts, off } : null;
    };
    const few = fit(3, 0.04) ?? fit(4, 0.04);
    if (oval < 0.06 && (!few || oval < few.off * 0.8)) {
      const many = few ? null : (fit(5, 0.018) ?? fit(6, 0.024));
      if (many && many.off < oval * 0.5)
        return { type: "poly", closed: true, pts: many.pts.map((c) => clean(snap(c, shapes))) };
      const aspect = lb.w / lb.h;
      if (aspect > 0.76 && aspect < 1.32)
        return {
          type: "circle",
          c: clean(snap({ x: lb.cx, y: lb.cy }, shapes, 14)),
          r: (lb.w + lb.h) / 4,
        };
      return { type: "oval", c: { x: lb.cx, y: lb.cy }, rx: lb.w / 2, ry: lb.h / 2 };
    }
    if (!few) return null;
    const pts = few.pts.length === 3 ? triangle(few.pts, shapes) : four(few.pts, shapes);
    return { type: "poly", closed: true, pts };
  }
  const open = resample(raw, 40);
  for (const k of [3, 4]) {
    const f = bestCorners(open, k, false);
    if (f.off / diag < 0.02)
      return { type: "poly", closed: false, pts: f.pts.map((c) => clean(snap(c, shapes))) };
  }
  return null;
}
/** Whether a shape is whole. A line, or a corner, may be the start of something more. */
export const isWhole = (s: Shape): boolean =>
  s.type !== "line" && !(s.type === "poly" && !s.closed);

/** A whole shape while the pointer is still down after it was caught: it grows and shrinks. */
export function pullShape(s: Shape, from: Pt, to: Pt): Shape {
  if (s.type === "angle") return s;
  const b = box([s.type === "poly" ? s.pts : drawn(s)[0]]);
  const c = { x: b.cx, y: b.cy };
  const k = Math.max(0.2, Math.min(5, dist(to, c) / (dist(from, c) || 1)));
  return mapShape(s, (p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }), k);
}
const clean = (p: Pt): Pt => ({ x: p.x, y: p.y });
function triangle(c: Pt[], shapes: Shape[]): Pt[] {
  const t = c.map((p) => snap(p, shapes));
  // the side nearest level becomes level, then a corner that is nearly square becomes square
  let side = -1,
    off = 0.16;
  for (let i = 0; i < 3; i++) {
    const a = t[i],
      b = t[(i + 1) % 3];
    const e = Math.abs(Math.atan((b.y - a.y) / (b.x - a.x || 1e-6)));
    if (e < off) {
      off = e;
      side = i;
    }
  }
  if (side >= 0) {
    const a = t[side],
      b = t[(side + 1) % 3];
    const y = a.held ? a.y : b.held ? b.y : (a.y + b.y) / 2;
    t[side] = { ...a, y: a.held ? a.y : y };
    t[(side + 1) % 3] = { ...b, y: b.held ? b.y : y };
  }
  for (let i = 0; i < 3; i++) {
    const v = t[i],
      a = t[(i + 1) % 3],
      b = t[(i + 2) % 3];
    // with a level base, only a corner on that base is squared: the top's would tilt it again
    if (side >= 0 && i !== side && i !== (side + 1) % 3) continue;
    if (Math.abs(angleAt(a, v, b) - 90) > 11) continue;
    const [fix, move, mi] =
      Math.abs(a.y - v.y) < Math.abs(b.y - v.y) ? [a, b, (i + 2) % 3] : [b, a, (i + 1) % 3];
    const w = Math.atan2(fix.y - v.y, fix.x - v.x),
      L = dist(v, move);
    const s = Math.sign(Math.sin(Math.atan2(move.y - v.y, move.x - v.x) - w)) || 1;
    t[mi] = {
      x: v.x + Math.cos(w + (s * Math.PI) / 2) * L,
      y: v.y + Math.sin(w + (s * Math.PI) / 2) * L,
    };
    break;
  }
  return t.map(clean);
}
function four(c: Pt[], shapes: Shape[]): Pt[] {
  const lean = c.map((v, i) => Math.abs(angleAt(c.at(i - 1)!, v, c[(i + 1) % 4]) - 90));
  const square = Math.max(...lean) < 22 && lean.reduce((n, d) => n + d, 0) / 4 < 13;
  if (!square) {
    const t = c.map((p) => snap(p, shapes));
    for (let i = 0; i < 4; i++) {
      const [a, b] = [t[i], t[(i + 1) % 4]];
      if (Math.abs(Math.atan((b.y - a.y) / (b.x - a.x || 1e-6))) > 0.14 || a.held || b.held)
        continue;
      const y = (a.y + b.y) / 2;
      t[i] = { ...a, y };
      t[(i + 1) % 4] = { ...b, y };
    }
    return t.map(clean);
  }
  // how far the four sides together lean from level and upright
  const tilt =
    c.reduce((n, v, i) => {
      const w = c[(i + 1) % 4];
      const a = Math.atan2(w.y - v.y, w.x - v.x);
      return n + a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
    }, 0) / 4;
  if (Math.abs(tilt) < 0.21) {
    const xs = c.map((p) => p.x).sort((a, b) => a - b),
      ys = c.map((p) => p.y).sort((a, b) => a - b);
    const x0 = (xs[0] + xs[1]) / 2,
      x1 = (xs[2] + xs[3]) / 2,
      y0 = (ys[0] + ys[1]) / 2;
    let y1 = (ys[2] + ys[3]) / 2;
    if (Math.abs((x1 - x0) / (y1 - y0) - 1) < 0.1) y1 = y0 + (x1 - x0);
    return [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ];
  }
  return c.map((p) => clean(snap(p, shapes)));
}
/** A little arc or corner drawn across an angle becomes the angle's mark. */
function angleMark(p: Pt[], b: Box, diag: number, shapes: Shape[]): Shape | null {
  if (diag > 80 || diag < 9) return null;
  for (const s of shapes) {
    const sides = shapes.flatMap(segs);
    for (const v of cornersOf(s)) {
      if (dist(v, { x: b.cx, y: b.cy }) > 62) continue;
      const arms = sides.flatMap(([a, z]) => (dist(a, v) < 3 ? [z] : dist(z, v) < 3 ? [a] : []));
      const on = (q: Pt) => arms.find((e) => dist(q, onSeg(q, [v, e])) < 13);
      const a = on(p[0]),
        z = on(p.at(-1)!);
      if (!a || !z || a === z) continue;
      const square = Math.abs(angleAt(a, v, z) - 90) < 2.5;
      return {
        type: "angle",
        v: clean(v),
        a: clean(a),
        b: clean(z),
        square,
        r: square ? 17 : Math.max(20, Math.min(46, (dist(p[0], v) + dist(p.at(-1)!, v)) / 2)),
      };
    }
  }
  return null;
}
/** A shape as the strokes that draw it. */
export function drawn(s: Shape): Pt[][] {
  const ring = (c: Pt, rx: number, ry: number) =>
    Array.from({ length: 73 }, (_, i) => ({
      x: c.x + rx * Math.cos((i * Math.PI) / 36 - Math.PI / 2),
      y: c.y + ry * Math.sin((i * Math.PI) / 36 - Math.PI / 2),
    }));
  if (s.type === "circle") return [ring(s.c, s.r, s.r)];
  if (s.type === "oval") return [ring(s.c, s.rx, s.ry)];
  if (s.type === "angle") {
    const u = (e: Pt) => {
      const L = dist(e, s.v) || 1;
      return { x: (e.x - s.v.x) / L, y: (e.y - s.v.y) / L };
    };
    const a = u(s.a),
      z = u(s.b);
    if (s.square)
      return [
        [
          [a.x, a.y],
          [a.x + z.x, a.y + z.y],
          [z.x, z.y],
        ].map(([x, y]) => ({ x: s.v.x + x * s.r, y: s.v.y + y * s.r })),
      ];
    const w0 = Math.atan2(a.y, a.x);
    const d = Math.atan2(Math.sin(Math.atan2(z.y, z.x) - w0), Math.cos(Math.atan2(z.y, z.x) - w0));
    return [
      Array.from({ length: 21 }, (_, i) => ({
        x: s.v.x + s.r * Math.cos(w0 + (d * i) / 20),
        y: s.v.y + s.r * Math.sin(w0 + (d * i) / 20),
      })),
    ];
  }
  return [s.type === "poly" && s.closed ? [...s.pts, s.pts[0]] : s.pts];
}
