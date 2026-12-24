// Writing as a shaky mouse makes it, the same every run. Made from the neat hand, so a real student's
// writing is harder than this: it shows the clean-up still works, not how well it reads people.
import { curve, resample, type Pt } from "./geometry";
import { HAND, METRIC } from "./hand";
import type { Written } from "./rows";

export function hand(seed = 7) {
  let n = seed;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const mid = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  let id = 1;
  /** One drawing, `size` tall, its top left near (x, y). */
  const shaky = (strokes: Pt[][], x: number, y: number, size: number, bad: number): Pt[][] => {
    const [slant, turn, wide] = [mid() * 0.28 * bad, mid() * 0.2 * bad, 1 + mid() * 0.35 * bad];
    return strokes.map((s) => {
      const f = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6];
      const [dx, dy] = [mid() * 0.06 * bad, mid() * 0.06 * bad];
      const wave = 0.045 * bad;
      return resample(s, 34).map((p, i) => {
        const u =
          p.x * wide +
          (0.5 - p.y) * slant +
          dx +
          wave * (Math.sin(i / 3 + f[0]) + 0.6 * Math.sin(i / 1.4 + f[1]));
        const v = p.y + dy + wave * (Math.cos(i / 2.7 + f[2]) + 0.6 * Math.sin(i / 1.6 + f[3]));
        return {
          x: x + size * (u * Math.cos(turn) - v * Math.sin(turn)) + mid() * 0.8,
          y: y + size * (u * Math.sin(turn) + v * Math.cos(turn)) + mid() * 0.8,
        };
      });
    });
  };
  /** A line of algebra; "²" is a raised 2. */
  const line = (text: string, bad: number): Written[] => {
    const size = 38 + rnd() * 22;
    let x = 100;
    return [...text].flatMap((c) => {
      const up = c === "²";
      const l = up ? "2" : c;
      const s = up ? size * 0.6 : size * (0.9 + rnd() * 0.25);
      const y = 200 + (rnd() - 0.5) * size * 0.2 - (up ? size * 0.3 : 0);
      const drawn = shaky(HAND[l].map(curve), x, y, s, bad);
      x += s * (METRIC[l].w + 0.25 + rnd() * 0.15);
      return drawn.map((raw) => ({ id: id++, raw }));
    });
  };
  return { shaky, line, rnd };
}
