// An ear like a leaf: a cup of fur along a stalk, which leans, turns on its stalk toward a sound, and folds over.
import { RAD, clamp, facet, mix3, type Tones, type Turn, type V3 } from "./solid";

const add = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const blend = (a: V3, ka: number, b: V3, kb: number): V3 => [
  a[0] * ka + b[0] * kb,
  a[1] * ka + b[1] * kb,
  a[2] * ka + b[2] * kb,
];
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

/** `side`: -1 the one on our left. `out`: degrees outward from straight up; `turned`: 0 its cup to us, 90 to the side;
 *  `fold`: 0 to 1; `swing`: degrees it lags. `wide`: how wide it is along its length, the last at the tip. `z` tells
 *  whether it hangs before the head. */
export function leafEar(
  turn: Turn,
  side: number,
  root: V3,
  long: number,
  wide: readonly number[],
  pose: { out: number; turned: number; fold: number; swing: number },
  tones: { fur: Tones; inner: Tones; tip: Tones; back: Tones }
): { svg: string; z: number } {
  const steps = wide.length - 1,
    a = pose.out * RAD,
    t = pose.turned * RAD,
    bend = pose.fold * 2.75,
    swing = pose.swing * RAD * side,
    { fur, inner, tip, back } = tones;
  let c = root;
  const rows: { l: V3; m: V3; r: V3; li: V3; ri: V3 }[] = [];
  for (let k = 0; k <= steps; k++) {
    const u = k / steps,
      b = a + swing * u * 1.3,
      U: V3 = [Math.sin(b) * side, -Math.cos(b), -0.1],
      W0: V3 = [Math.cos(a), Math.sin(a) * side, 0],
      F0: V3 = [0, 0, 1];
    const W = blend(W0, Math.cos(t), F0, -Math.sin(t) * side),
      F = blend(F0, Math.cos(t), W0, Math.sin(t) * side),
      f = bend * clamp((u - 0.22) / 0.5);
    const dir = blend(U, Math.cos(f), F, Math.sin(f)),
      face = blend(F, Math.cos(f), U, -Math.sin(f)),
      w = wide[k],
      cup = Math.min(1, w / 6);
    if (k) c = add(c, dir, long / steps);
    rows.push({
      l: turn(add(add(c, W, -w), face, 2 * cup)),
      r: turn(add(add(c, W, w), face, 2 * cup)),
      m: turn(add(c, face, -1.8 * cup)),
      li: turn(add(add(c, W, -w * 0.6), face, cup)),
      ri: turn(add(add(c, W, w * 0.6), face, cup)),
    });
  }
  // the rims first and then the cups, so that no line of a light rim shows across a dark cup
  let svg = "",
    cups = "";
  for (let k = 0; k < steps; k++) {
    const x = rows[k],
      y = rows[k + 1],
      last = k === steps - 1;
    if (area([x.l, x.r, y.r, y.l]) < 0) {
      const edge = last ? tip : fur,
        point = mix3(x.m, y.m, 0.55);
      svg += facet([x.l, x.m, y.m, y.l], edge) + facet([x.m, x.r, y.r, y.m], edge);
      cups += last
        ? facet([x.li, x.m, point], inner) + facet([x.m, x.ri, point], inner)
        : facet([x.li, x.m, y.m, y.li], inner) + facet([x.m, x.ri, y.ri, y.m], inner);
    } else {
      svg += cups;
      cups = "";
      const b = k > steps - 3 ? tip : back;
      svg += facet([x.l, x.m, y.m, y.l], b) + facet([x.m, x.r, y.r, y.m], b);
    }
  }
  return { svg: `<g>${svg}${cups}</g>`, z: rows[steps].m[2] };
}

/** A round ear with a rim: `drop`: degrees it leans down and out; `turned`: 0 its cup to us, 90 to the side; `swing`: degrees it
 *  lags. `at` is its foot, `r` and `inside` how large it is and its cup. */
export function roundEar(
  turn: Turn,
  side: number,
  at: V3,
  r: number,
  inside: number,
  pose: { drop: number; turned?: number; swing?: number },
  { fur, inner, back }: { fur: Tones; inner: Tones; back: Tones }
): { svg: string; z: number } {
  const d = (pose.drop + (pose.swing ?? 0) * side) * RAD,
    t = (pose.turned ?? 0) * RAD,
    N = 9;
  const point = (x: number, y: number, z: number): V3 => {
    const u = x * Math.cos(t) - z * Math.sin(t),
      w = z * Math.cos(t) + x * Math.sin(t);
    return turn([
      at[0] + side * (u * Math.cos(d) - y * Math.sin(d)),
      at[1] + y * Math.cos(d) + u * Math.sin(d),
      at[2] + w,
    ]);
  };
  const ring = (k: number, z: number) =>
    Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.3) / N) * 360 * RAD;
      return point(Math.cos(a) * k * 0.96, -r * 0.62 + Math.sin(a) * k, z);
    });
  const rim = ring(r, 0),
    cup = ring(inside, 1.2),
    far = ring(r * 0.8, -4),
    deep = point(0, -r * 0.56, -2.6),
    behind = point(0, -r * 0.62, -6);
  const next = (l: V3[], i: number) => l[(i + 1) % N],
    shown = area(rim) * side > 0;
  const svg = shown
    ? rim.map((v, i) => facet([far[i], next(far, i), next(rim, i), v], back)).join("") +
      rim.map((v, i) => facet([v, next(rim, i), next(cup, i), cup[i]], fur)).join("") +
      cup.map((v, i) => facet([v, next(cup, i), deep], inner)).join("")
    : rim.map((v, i) => facet([v, next(rim, i), next(far, i), far[i]], back)).join("") +
      far.map((v, i) => facet([v, next(far, i), behind], back)).join("");
  return { svg: `<g>${svg}</g>`, z: deep[2] };
}
