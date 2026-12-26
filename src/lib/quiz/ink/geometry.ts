// Points and boxes, for the shapes and the ink.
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
