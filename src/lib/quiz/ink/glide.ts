// A rough drawing turning into the shape it was meant to be: a short glide, so it settles and never jumps.
import { dist, resample, type Pt } from "./geometry";

export const GLIDE_MS = 190;

/** The drawing's points laid along the shape, the same way round and from the same place. */
export function laidAlong(from: Pt[], to: Pt[], n = 96): { a: Pt[]; z: Pt[] } {
  const a = resample(from, n);
  const loop = dist(to[0], to.at(-1)!) < 0.01;
  const ways = [to, [...to].reverse()].flatMap((line) => {
    const even = resample(line, n);
    if (!loop) return [even];
    // a loop may start anywhere: try it turned an eighth at a time
    return Array.from({ length: 8 }, (_, k) => {
      const s = Math.round((k * (n - 1)) / 8);
      return [...even.slice(s, -1), ...even.slice(0, s + 1)];
    });
  });
  const off = (z: Pt[]) => a.reduce((sum, p, i) => sum + dist(p, z[i]), 0);
  return { a, z: ways.reduce((best, z) => (off(z) < off(best) ? z : best)) };
}

/** Where the line is `ms` into the glide. */
export function glideAt({ a, z }: { a: Pt[]; z: Pt[] }, ms: number): Pt[] {
  const e = 1 - (1 - Math.max(0, Math.min(1, ms / GLIDE_MS))) ** 4;
  return a.map((p, i) => ({ x: p.x + (z[i].x - p.x) * e, y: p.y + (z[i].y - p.y) * e }));
}
