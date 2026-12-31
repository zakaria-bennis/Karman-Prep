import { describe, expect, it } from "vitest";
import { numberAt, wasAt, type Box, type Panel } from "./words";

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
/** The sizes as measured on a laptop, a small laptop and a phone; the number at its widest, 100%. */
const PANELS = {
  laptop: {
    h: 660,
    num: { x: 76, w: 500, h: 172 },
    was: { x: 700, w: 170, h: 31 },
    say: [78, 560],
  },
  small: { h: 420, num: { x: 76, w: 400, h: 140 }, was: { x: 520, w: 170, h: 31 }, say: [78, 322] },
  phone: { h: 420, num: { x: 34, w: 215, h: 84 }, was: { x: 263, w: 90, h: 20 }, say: [36, 362] },
} as const;

describe.each(Object.entries(PANELS))("the words on a %s", (_, m) => {
  it("stay in the panel and off each other, from any level to any other", () => {
    const say = { x: m.say[0], y: m.say[1], w: 330, h: 64 };
    for (let from = 0; from <= 100; from += 4)
      for (let now = 0; now <= 100; now += 4) {
        const p: Panel = { h: m.h, from, now, num: m.num, was: m.was, say };
        const at = `${from} to ${now}`;
        for (const t of [0, 0.25, 0.5, 0.75, 1]) {
          const y = numberAt(p, m.h * (1 - (from + (now - from) * t) / 100), t);
          expect(y, at).toBeGreaterThanOrEqual(8);
          expect(y + m.num.h, at).toBeLessThanOrEqual(say.y);
        }
        const was = { ...m.was, y: wasAt(p) };
        expect(was.y, at).toBeGreaterThanOrEqual(0);
        expect(was.y + was.h, at).toBeLessThanOrEqual(m.h);
        const num = { ...m.num, y: numberAt(p, m.h * (1 - now / 100), 1) };
        expect(apart(was, num), at).toBe(true);
        expect(apart(was, say), at).toBe(true);
      }
  });
});
