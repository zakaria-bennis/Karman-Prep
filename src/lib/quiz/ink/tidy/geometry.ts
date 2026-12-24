// What the clean-up of a student's writing is made of: points, and a shaky stroke made calm.
// Everything in this folder runs in the student's own browser: no AI, nothing sent anywhere.
export type Pt = { x: number; y: number };
export type Box = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
};

export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const pathLen = (p: Pt[]) => p.slice(1).reduce((n, q, i) => n + dist(p[i], q), 0);
export const box = (strokes: Pt[][]): Box => {
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const s of strokes)
    for (const p of s) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};
export function resample(p: Pt[], n: number): Pt[] {
  const total = pathLen(p);
  if (p.length < 2 || total < 1e-6) return Array.from({ length: n }, () => ({ ...p[0] }));
  const out = [{ ...p[0] }];
  const step = total / (n - 1);
  let left = step,
    i = 1,
    at = p[0];
  while (out.length < n - 1 && i < p.length) {
    const d = dist(at, p[i]);
    if (d >= left) {
      at = { x: at.x + ((p[i].x - at.x) * left) / d, y: at.y + ((p[i].y - at.y) * left) / d };
      out.push(at);
      left = step;
    } else {
      left -= d;
      at = p[i];
      i++;
    }
  }
  while (out.length < n) out.push({ ...p[p.length - 1] });
  return out;
}
export const evenly = (p: Pt[], gap: number) =>
  resample(p, Math.max(2, Math.min(400, Math.round(pathLen(p) / gap) + 1)));

/** A shaky stroke made calm: a soft average along it that lets go at real corners and at both ends. */
export function smooth(p: Pt[], strength = 1): Pt[] {
  if (p.length < 3) return p.map((q) => ({ ...q }));
  let q = evenly(p, 2.5);
  const n = q.length,
    k = 4;
  const bend = q.map((_, i) => {
    if (i < k || i >= n - k) return 0;
    const a = Math.atan2(q[i].y - q[i - k].y, q[i].x - q[i - k].x);
    const b = Math.atan2(q[i + k].y - q[i].y, q[i + k].x - q[i].x);
    return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
  });
  const corner = bend.map(
    (b, i) => b > 1.25 && b >= Math.max(...bend.slice(Math.max(0, i - k), i + k + 1))
  );
  const near = q.map((_, i) => {
    let d = Math.min(i, n - 1 - i);
    for (let j = Math.max(0, i - 9); j <= Math.min(n - 1, i + 9); j++)
      if (corner[j]) d = Math.min(d, Math.abs(i - j));
    return d;
  });
  for (let pass = 0; pass < 2; pass++)
    q = q.map((pt, i) => {
      const r = Math.min(near[i], Math.round(6 * strength));
      if (r < 1) return pt;
      let x = 0,
        y = 0,
        w = 0;
      for (let j = -r; j <= r; j++) {
        const g = Math.exp(-(j * j) / (r * r * 0.5));
        x += q[i + j].x * g;
        y += q[i + j].y * g;
        w += g;
      }
      return { x: x / w, y: y / w };
    });
  return q;
}

/** A curve through a few points; a point given twice is a sharp corner. */
export function curve(ctrl: number[][]): Pt[] {
  const runs: Pt[][] = [[]];
  ctrl.forEach((c, i) => {
    const p = { x: c[0], y: c[1] };
    runs.at(-1)!.push(p);
    if (i + 1 < ctrl.length && ctrl[i + 1][0] === c[0] && ctrl[i + 1][1] === c[1]) runs.push([]);
  });
  const out: Pt[] = [];
  for (const r of runs) {
    if (r.length < 2) {
      out.push(...r);
      continue;
    }
    // a loop (0, 8) meets itself smoothly
    const loop = r.length > 4 && r[0].x === r.at(-1)!.x && r[0].y === r.at(-1)!.y;
    for (let i = 0; i < r.length - 1; i++) {
      const a = r[i - 1] ?? (loop ? r.at(-2)! : r[i]),
        b = r[i],
        c = r[i + 1],
        d = r[i + 2] ?? (loop ? r[1] : c);
      for (let t = 0; t < 1; t += 0.1) {
        const f = (k: "x" | "y") =>
          0.5 *
          (2 * b[k] +
            (c[k] - a[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
            (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
        out.push({ x: f("x"), y: f("y") });
      }
    }
    out.push(r.at(-1)!);
  }
  return out;
}
