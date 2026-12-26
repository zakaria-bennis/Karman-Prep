// The pen's feel and the squaring up of a held shape, on real people's drawings.
import { describe, expect, it } from "vitest";
import { box, dist, resample, type Pt } from "./geometry";
import { GLIDE_MS, glideAt, laidAlong } from "./glide";
import { PEN_SETTINGS, PenModel } from "./pen-model";
import { REAL, type RealPoint } from "./real-drawings.fixture";
import { drawn, isWhole, pullShape, shapeOf, type Shape } from "./shapes";

const inked = (p: RealPoint[], kind: keyof typeof PEN_SETTINGS = "mouse") => {
  const m = new PenModel(PEN_SETTINGS[kind], p[0].x, p[0].y, p[0].t);
  for (const q of p.slice(1)) m.move(q.x, q.y, q.t);
  return m.lift(p.at(-1)!.x, p.at(-1)!.y);
};
const all = Object.values(REAL).flat();
const nameOf = (s: Shape | null) =>
  !s ? "none" : s.type === "poly" ? (s.closed ? `${s.pts.length}` : "open") : s.type;

describe("the pen", () => {
  it("starts and ends where the hand did", () => {
    for (const p of all) {
      const ink = inked(p);
      expect(dist(ink[0], p[0])).toBeLessThan(1);
      expect(dist(ink.at(-1)!, p.at(-1)!)).toBeLessThan(1);
    }
  });

  it("keeps close to the hand: what is drawn stays what was drawn", () => {
    const off = all.flatMap((p) => {
      const ink = resample(inked(p), 240);
      return resample(p, 40).map((q) => Math.min(...ink.map((k) => dist(k, q))));
    });
    off.sort((a, b) => a - b);
    expect(off[Math.floor(off.length / 2)]).toBeLessThan(2);
    expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(10);
  });

  it("takes the shake out of a slow line", () => {
    const shaky = Array.from({ length: 60 }, (_, i) => ({
      x: i * 3,
      y: 100 + (i % 2 ? 1.6 : -1.6),
      t: i * 10,
    }));
    const ink = inked(shaky).slice(12, -12);
    expect(box([ink]).h).toBeLessThan(1);
  });

  it("is never a broken number, however the browser stamps its samples", () => {
    const m = new PenModel(PEN_SETTINGS.pen, 0, 0, 5);
    for (const [x, t] of [
      [1, 5],
      [9, 5],
      [20, 4],
      [60, 4000],
    ])
      m.move(x, x, t);
    for (const p of m.lift(60, 60)) expect(Number.isFinite(p.x + p.y + p.p!)).toBe(true);
  });
});

describe("a shape drawn and held", () => {
  const share = (kind: keyof typeof REAL, names: string[]) =>
    REAL[kind].filter((p) => names.includes(nameOf(shapeOf(inked(p), [])))).length /
    REAL[kind].length;

  it("is the shape that was meant", () => {
    expect(share("triangle", ["3"])).toBeGreaterThan(0.85);
    expect(share("square", ["4"])).toBeGreaterThan(0.85);
    expect(share("circle", ["circle", "oval"])).toBeGreaterThan(0.85);
    expect(share("line", ["line"])).toBeGreaterThan(0.85);
  });

  it("a scribble is mostly left as it is", () => {
    expect(share("squiggle", ["none"])).toBeGreaterThan(0.6);
  });

  it("meets the corner of a shape already there", () => {
    const tri: Shape = {
      type: "poly",
      closed: true,
      pts: [
        { x: 100, y: 300 },
        { x: 300, y: 300 },
        { x: 300, y: 100 },
      ],
    };
    const line = shapeOf(
      [
        { x: 105, y: 294 },
        { x: 200, y: 240 },
        { x: 380, y: 140 },
      ],
      [tri]
    );
    expect(line).toMatchObject({ type: "line" });
    expect((line as { pts: Pt[] }).pts[0]).toEqual({ x: 100, y: 300 });
  });

  it("grows with the pointer when whole; a line or a corner may be the start of more", () => {
    const circle: Shape = { type: "circle", c: { x: 0, y: 0 }, r: 50 };
    expect(isWhole(circle)).toBe(true);
    const grown = pullShape(circle, { x: 50, y: 0 }, { x: 100, y: 0 });
    expect(grown.type === "circle" && grown.r).toBeCloseTo(100, 0);
    expect(isWhole({ type: "line", pts: [] })).toBe(false);
    expect(isWhole({ type: "poly", closed: false, pts: [] })).toBe(false);
  });

  it("glides from the drawing to the shape without turning inside out", () => {
    const p = inked(REAL.circle[0]);
    const s = drawn(shapeOf(p, [])!)[0];
    const way = laidAlong(p, s);
    expect(Math.max(...way.a.map((q, i) => dist(q, way.z[i])))).toBeLessThan(70);
    expect(glideAt(way, 0)[5]).toEqual(way.a[5]);
    expect(dist(glideAt(way, GLIDE_MS)[5], way.z[5])).toBeLessThan(0.01);
  });
});
