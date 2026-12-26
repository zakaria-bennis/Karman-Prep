// Small solids: points with depth, flat facets that take the light by how they face, and nothing else. A face and the
// things it wears are made of the same facets under the same light, so what is worn belongs to the head.
export type V3 = readonly [number, number, number];
export type V2 = readonly [number, number];
export const RAD = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const n = (v: number) => +v.toFixed(2);
export const mix3 = (a: V3, b: V3, k: number): V3 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export type Turn = (p: V3) => V3;

/** Turns a point the way the head is turned: `yaw` to the viewer's right, `pitch` up. Up is negative y, near is more z. */
export const turning = (yaw: number, pitch: number, pivot = -20): Turn => {
  const cy = Math.cos(yaw * RAD),
    sy = Math.sin(yaw * RAD),
    cp = Math.cos(pitch * RAD),
    sp = Math.sin(pitch * RAD);
  return ([x, y, z]) => {
    const near = z * cy - x * sy;
    return [x * cy + z * sy, pivot + (y - pivot) * cp - near * sp, near * cp + (y - pivot) * sp];
  };
};
const LIGHT: V3 = [-0.52, -0.62, 0.59];
export const normal = (a: V3, b: V3, c: V3): V3 => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const m: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...m) || 1;
  return [m[0] / l, m[1] / l, m[2] / l];
};
/** How lit a facet is, 0 to 1, from the way it faces (turned to face the viewer first). */
export const lit = (pts: readonly V3[]) => {
  let m = normal(pts[0], pts[1], pts[2]);
  if (m[2] < 0) m = [-m[0], -m[1], -m[2]];
  return clamp(0.5 + 0.5 * (m[0] * LIGHT[0] + m[1] * LIGHT[1] + m[2] * LIGHT[2]));
};
export const mix = (a: string, b: string, k: number) =>
  `#${[1, 3, 5]
    .map((i) => {
      const f = parseInt(a.slice(i, i + 2), 16);
      return Math.round(f + (parseInt(b.slice(i, i + 2), 16) - f) * clamp(k))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
/** Three tones of one material: in shade, as it is, in the light. */
export type Tones = readonly [string, string, string];
export const tone = ([dark, own, light]: Tones, k: number) =>
  k < 0.62 ? mix(dark, own, (k - 0.2) / 0.42) : mix(own, light, (k - 0.62) / 0.34);
export const line = (pts: readonly (V3 | V2)[]) =>
  `M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join("L")}`;
export const shape = (pts: readonly (V3 | V2)[]) => `${line(pts)}Z`;
/** A facet, with a hair of its own color round it so no seam shows. */
export const facet = (pts: readonly V3[], tones: Tones, more = "") => {
  const fill = tone(tones, lit(pts));
  return `<path d="${shape(pts)}" fill="${fill}" stroke="${fill}" stroke-width=".5" stroke-linejoin="round" ${more}/>`;
};
export const flat = (pts: readonly (V3 | V2)[], fill: string, more = "") =>
  `<path d="${shape(pts)}" fill="${fill}" ${more}/>`;
export const facing = (pts: readonly V3[]) =>
  (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) -
  (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]);
export const depth = (pts: readonly V3[]) => pts.reduce((s, p) => s + p[2], 0) / pts.length;
/** The outline round a set of points. */
export const hull = (pts: readonly V3[]): V2[] => {
  const s = pts.map((p) => [p[0], p[1]] as V2).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l: V2[]) => {
    const h: V2[] = [];
    for (const p of l) {
      while (
        h.length > 1 &&
        (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) -
          (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <=
          0
      )
        h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(s), ...half([...s].reverse())];
};
/** Where a flat drawing lies when it is held `z` before the head's middle: an svg transform that turns with the head. */
export const planeOf = (turn: Turn, z: number) => {
  const o = turn([0, 0, z]),
    x = turn([1, 0, z]),
    y = turn([0, 1, z]);
  return `matrix(${[x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]].map((v) => +v.toFixed(4)).join(" ")})`;
};
