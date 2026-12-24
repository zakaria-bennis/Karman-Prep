import { box, curve, dist, pathLen, resample, smooth, type Pt } from "./geometry";
import { ALSO, HAND } from "./hand";

export type Reading = { label: string; sure: number; other?: string };

// ---- reading one letter: the points as a cloud, whatever the order or direction of the strokes ----
const N = 36;
function cloud(strokes: Pt[][]): Pt[] {
  const total = strokes.reduce((n, s) => n + Math.max(1e-3, pathLen(s)), 0);
  const pts: Pt[] = [];
  strokes.forEach((s) =>
    pts.push(...resample(s, Math.max(3, Math.round((N * Math.max(1e-3, pathLen(s))) / total))))
  );
  while (pts.length > N) pts.splice(Math.floor(pts.length / 2), 1);
  while (pts.length < N) pts.push({ ...pts.at(-1)! });
  const b = box([pts]);
  const size = Math.max(b.w, b.h, 1e-6);
  return pts.map((p) => ({ x: (p.x - b.cx) / size, y: (p.y - b.cy) / size }));
}
function cloudGap(a: Pt[], b: Pt[]): number {
  let sum = 0;
  const used = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    let best = 1e9,
      k = 0;
    for (let j = 0; j < N; j++)
      if (!used[j]) {
        const d = (a[i].x - b[j].x) ** 2 + (a[i].y - b[j].y) ** 2;
        if (d < best) {
          best = d;
          k = j;
        }
      }
    used[k] = 1;
    sum += Math.sqrt(best) * (1 - (0.6 * i) / N);
  }
  return sum / N;
}
const near = (a: Pt[], b: Pt[]) => {
  let s = 0;
  for (const p of a) {
    let m = 1e9;
    for (const q of b) m = Math.min(m, (p.x - q.x) ** 2 + (p.y - q.y) ** 2);
    s += Math.sqrt(m);
  }
  return s / N;
};
const turn = (p: Pt, a: number, sx: number): Pt => ({
  x: p.x * sx * Math.cos(a) - p.y * Math.sin(a),
  y: p.x * sx * Math.sin(a) + p.y * Math.cos(a),
});
const KNOWN: { label: string; strokes: number; c: Pt[] }[] = [];
for (const [label, first] of Object.entries(HAND)) {
  if ("-=./".includes(label)) continue;
  for (const way of [first, ...(ALSO[label] ?? [])])
    for (const [a, sx] of [
      [0, 1],
      [0.16, 1],
      [-0.16, 1],
      [0, 1.35],
      [0, 0.75],
    ])
      KNOWN.push({
        label,
        strokes: way.length,
        c: cloud(way.map((s) => curve(s).map((p) => turn(p, a, sx)))),
      });
}
export const straight = (s: Pt[]) => {
  const L = pathLen(s);
  return L < 1e-3 ? 1 : dist(s[0], s.at(-1)!) / L;
};
/** How far a stroke strays from the straight line between its ends, for its length. */
const stray = (s: Pt[]) => {
  const a = s[0],
    b = s.at(-1)!,
    L = dist(a, b);
  if (L < 1e-3) return 1;
  return (
    Math.max(
      ...s.map((p) => Math.abs((b.y - a.y) * p.x - (b.x - a.x) * p.y + b.x * a.y - b.y * a.x) / L)
    ) / L
  );
};
export const isBar = (s: Pt[]) => {
  const b = box([s]);
  return (
    Math.min(lean(s), 180 - lean(s)) < 30 &&
    (stray(smooth(s)) < 0.24 || straight(s) > 0.84 || b.h < 0.42 * b.w)
  );
};
/** How a tall stroke bows: right of its own line above 0, left of it below, about 0 when it is straight. */
const bow = (s: Pt[]) => {
  const p = resample(smooth(s), 24),
    [a, b] = p[0].y < p.at(-1)!.y ? [p[0], p.at(-1)!] : [p.at(-1)!, p[0]],
    L = dist(a, b) || 1;
  return (
    p.reduce((n, q) => n + ((b.y - a.y) * q.x - (b.x - a.x) * q.y + b.x * a.y - b.y * a.x) / L, 0) /
    24 /
    L
  );
};
export const lean = (s: Pt[]) =>
  Math.abs(Math.atan2(s.at(-1)!.y - s[0].y, s.at(-1)!.x - s[0].x)) * (180 / Math.PI);

/** What a letter is, and how sure that is: 0 a coin toss, 1 plain. `em`: how tall writing is here. */
export function read(strokes: Pt[][], em = 44): Reading {
  const b = box(strokes);
  if (Math.max(b.w, b.h) < em * 0.2) return { label: ".", sure: strokes.length === 1 ? 0.9 : 0.4 };
  const flat = strokes.map((s) => {
    const a = lean(s);
    if (isBar(s)) return "h";
    return straight(s) > 0.86
      ? Math.min(a, 180 - a) < 24
        ? "h"
        : Math.abs(a - 90) < 20
          ? "v"
          : "d"
      : "c";
  });
  if (strokes.length === 1 && flat[0] === "h") return { label: "-", sure: 1 };
  if (strokes.length === 1 && flat[0] === "v" && straight(strokes[0]) > 0.9) {
    const w = bow(strokes[0]);
    if (Math.abs(w) > 0.055) return { label: w > 0 ? ")" : "(", sure: 0.8 };
    if (straight(strokes[0]) > 0.93) return { label: "1", sure: 0.9 };
  }
  if (strokes.length === 1 && flat[0] === "d" && straight(strokes[0]) > 0.94)
    return { label: "/", sure: 0.7 };
  if (strokes.length === 2 && flat.every((f) => f === "h")) return { label: "=", sure: 1 };
  const c = cloud(strokes);
  const best = new Map<string, number>();
  for (const k of KNOWN) {
    const g =
      near(c, k.c) +
      near(k.c, c) +
      0.6 * Math.min(cloudGap(c, k.c), cloudGap(k.c, c)) +
      0.012 * Math.abs(k.strokes - strokes.length);
    if (g < (best.get(k.label) ?? 1e9)) best.set(k.label, g);
  }
  if (strokes.length === 2 && flat.includes("v") && flat.includes("h"))
    for (const l of ["+"]) best.set(l, (best.get(l) ?? 1) * 0.7);
  const order = [...best].sort((p, q) => p[1] - q[1]);
  const [[label, g], [, g2]] = order;
  const sure = Math.max(0, Math.min(1, (g2 / g - 1) * 3.2)) * (g < 0.24 ? 1 : g < 0.32 ? 0.6 : 0.2);
  // the same shape at two sizes
  if (label === "c" && b.h > em * 0.85) return { label: "C", sure };
  if (label === "C" && b.h < em * 0.72) return { label: "c", sure };
  // what it would be if it cannot be a bracket
  const other = "()".includes(label) ? order.find(([l, d]) => !"()".includes(l) && d < 0.3) : null;
  return { label, sure, other: other?.[0] };
}
