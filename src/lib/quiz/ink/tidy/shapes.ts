// Rough shapes made true: triangles, rectangles, circles, lines that meet, and an angle's mark.
import { box, dist, evenly, pathLen, type Box, type Pt } from "./geometry";
import { straight } from "./read";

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

function corners(p: Pt[], tol: number): Pt[] {
  const keep = [0, p.length - 1],
    stack = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let worst = tol,
      at = -1;
    const L = dist(p[a], p[b]);
    for (let i = a + 1; i < b; i++) {
      const d =
        L < 1e-6
          ? dist(p[i], p[a])
          : Math.abs(
              (p[b].y - p[a].y) * p[i].x -
                (p[b].x - p[a].x) * p[i].y +
                p[b].x * p[a].y -
                p[b].y * p[a].x
            ) / L;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at > 0) {
      keep.push(at);
      stack.push([a, at], [at, b]);
    }
  }
  return keep.sort((a, b) => a - b).map((i) => p[i]);
}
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

/** The shape a stroke was meant to be, or null when it is writing. `em`: how tall writing is here. */
export function shapeOf(raw: Pt[], shapes: Shape[], em = 44): Shape | null {
  const p = evenly(raw, 3),
    b = box([p]),
    diag = Math.hypot(b.w, b.h),
    L = pathLen(p);
  const mark = angleMark(p, b, diag, shapes);
  if (mark) return mark;
  if (diag < Math.max(34, em * 0.9)) return null;
  const level = b.w > 1.45 * em && b.h < b.w * 0.22;
  if (
    straight(p) > 0.94 &&
    (level || diag > Math.max(90, 2 * em) || (diag > 40 && touches(p, shapes)))
  ) {
    let a = snap(p[0], shapes),
      z = snap(p.at(-1)!, shapes);
    if (!z.held) z = a.held || !z.held ? settle(a, z, shapes) : z;
    else if (!a.held) a = settle(z, a, shapes);
    const again = z.held ? z : snap(z, shapes, 9);
    return { type: "line", pts: [clean(a), clean(again)] };
  }
  const closed = dist(p[0], p.at(-1)!) < Math.max(18, diag * 0.24);
  if (closed && diag > Math.max(96, 2.1 * em)) {
    const r = p.map((q) => Math.hypot((q.x - b.cx) / (b.w / 2), (q.y - b.cy) / (b.h / 2)));
    const m = r.reduce((n, x) => n + x, 0) / r.length;
    const sd = Math.sqrt(r.reduce((n, x) => n + (x - m) ** 2, 0) / r.length);
    let c = merge(corners([...p, p[0]], diag * 0.085).slice(0, -1), diag * 0.16, true);
    c = c.filter((v, i) => angleAt(c.at(i - 1)!, v, c[(i + 1) % c.length]) < 152);
    const round = sd < 0.105 && m > 0.86;
    if (round && !(c.length === 4 && sd > 0.085) && c.length !== 3) {
      const aspect = b.w / b.h;
      if (aspect > 0.74 && aspect < 1.35) {
        const at = snap({ x: b.cx, y: b.cy }, shapes, 14);
        return { type: "circle", c: clean(at), r: (b.w + b.h) / 4 };
      }
      return { type: "oval", c: { x: b.cx, y: b.cy }, rx: b.w / 2, ry: b.h / 2 };
    }
    if (c.length === 3) return { type: "poly", closed: true, pts: triangle(c, shapes) };
    if (c.length === 4) return { type: "poly", closed: true, pts: four(c, shapes) };
    if (round) return { type: "circle", c: { x: b.cx, y: b.cy }, r: (b.w + b.h) / 4 };
    return null;
  }
  if (!closed && diag > Math.max(150, 3 * em)) {
    const c = merge(corners(p, diag * 0.06), diag * 0.14, false);
    const fit =
      c.length >= 3 &&
      c.length <= 5 &&
      L / c.slice(1).reduce((n, q, i) => n + dist(c[i], q), 0) < 1.09;
    if (fit) return { type: "poly", closed: false, pts: c.map((q) => clean(snap(q, shapes))) };
  }
  return null;
}
const clean = (p: Pt): Pt => ({ x: p.x, y: p.y });
const beside = (p: Pt[], shapes: Shape[]) => {
  const m = p[Math.floor(p.length / 2)];
  return shapes.some((s) => segs(s).some((sg) => dist(m, onSeg(m, sg)) < 16));
};
const touches = (p: Pt[], shapes: Shape[]) =>
  shapes.length > 0 &&
  !beside(p, shapes) &&
  !!snap(p[0], shapes).held &&
  !!snap(p.at(-1)!, shapes).held;
function merge(c: Pt[], r: number, loop: boolean): Pt[] {
  const out = [];
  for (const v of c) if (!out.length || dist(out.at(-1)!, v) > r) out.push(v);
  if (loop && out.length > 1 && dist(out[0], out.at(-1)!) < r) out.pop();
  return out;
}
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
  const square = c.every((v, i) => Math.abs(angleAt(c.at(i - 1)!, v, c[(i + 1) % 4]) - 90) < 17);
  if (!square) return c.map((p) => clean(snap(p, shapes)));
  const tilt = Math.atan2(c[1].y - c[0].y, c[1].x - c[0].x),
    q = Math.round(tilt / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(tilt - q) < 0.21) {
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

/** Scratching back and forth over something means: take it away. */
export function scratch(p: Pt[]): boolean {
  const q = evenly(p, 6),
    b = box([q]);
  if (q.length < 14 || pathLen(q) < 3.4 * Math.hypot(b.w, b.h)) return false;
  let turns = 0,
    way = 0,
    far = q[0].x;
  for (const { x } of q) {
    if (way >= 0 && x > far) {
      far = x;
      way = 1;
    } else if (way <= 0 && x < far) {
      far = x;
      way = -1;
    } else if (Math.abs(x - far) > Math.max(9, b.w * 0.3)) {
      turns++;
      way = -way;
      far = x;
    }
  }
  return turns >= 4 && b.w > 16;
}
