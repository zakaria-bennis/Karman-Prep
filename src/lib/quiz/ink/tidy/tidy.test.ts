// The clean-up of a student's writing (founder, 2026-12-24: "even if your mouse handwriting is bad we
// can fix it"), on writing made shaky the same way every run.
import { describe, expect, it } from "vitest";
import { dress, FIRST_EM } from "./dress";
import { box, curve, type Pt } from "./geometry";
import { Glide, GLIDE_MS } from "./glide";
import { compose } from "./rows";
import { hand } from "./shaky.fixture";
import { drawn, scratch, shapeOf, type Shape } from "./shapes";

const LINES = [
  "3x+7=31",
  "3x=24",
  "x=8",
  "5x=40",
  "x²+4x-5=0",
  "2(x+3)=14",
  "y=2x-1",
  "6²+b²=10²",
  "4x-9=15",
  "a=36",
  "7x=28",
  "y=x²-3",
];
const text = (l: { label: string; up: boolean }[]) =>
  l.map((g) => (g.up && g.label === "2" ? "²" : g.label)).join("");

/** Points along corners, as a hand draws them: a little off, and not quite closed. */
const rough = (corners: number[][], shake = 3): Pt[] =>
  curve(corners.flatMap((c) => [c, c])).map((p, i) => ({
    x: p.x + shake * Math.sin(i / 2.6),
    y: p.y + shake * Math.cos(i / 3.1),
  }));

describe("a line of algebra", () => {
  it("is read whole at an ordinary shake", () => {
    const h = hand();
    const read = Array.from({ length: 6 }, () => LINES).flat();
    const right = read.filter(
      (t) => text(compose(h.line(t, 0.6), "neat", FIRST_EM).letters) === t
    ).length;
    expect(right / read.length).toBeGreaterThan(0.95);
  });

  it("stands on one line, every number the same height", () => {
    const items = hand(3).line("3x=24", 0.8);
    const { out } = compose(items, "tidied", FIRST_EM);
    const tall = [...out.values()].filter((s) => s.length && box(s).h > 30).map(box);
    expect(tall).toHaveLength(3);
    for (const b of tall) {
      expect(Math.abs(b.y1 - tall[0].y1)).toBeLessThan(3);
      expect(Math.abs(b.h - tall[0].h)).toBeLessThan(4);
    }
  });

  it("does not make an exponent of the number after an equals sign", () => {
    const h = hand(5);
    for (let i = 0; i < 20; i++)
      expect(compose(h.line("x=8", 0.6), "neat", FIRST_EM).letters.at(-1)?.up).toBe(false);
  });

  it("stays as drawn when the student wants it so", () => {
    const items = hand().line("7x=28", 1);
    const { out } = compose(items, "written", FIRST_EM);
    for (const s of items) expect(out.get(s.id)).toEqual([s.raw]);
    const kept = items.map((s) => ({ ...s, keep: true }));
    const all = [...compose(kept, "neat", FIRST_EM).out.values()].flat();
    expect(all).toHaveLength(items.length);
    for (const s of items) expect(all).toContain(s.raw);
  });
});

describe("a rough shape", () => {
  const tri = shapeOf(rough([[480, 640], [690, 634], [696, 380], [486, 632]]), []) as Shape; // prettier-ignore

  it("a nearly right triangle is given its right angle", () => {
    expect(tri).toMatchObject({ type: "poly", closed: true });
    const p = (tri as Extract<Shape, { type: "poly" }>).pts;
    expect(p).toHaveLength(3);
    const square = p.some((v, i) => {
      const [a, b] = [p[(i + 1) % 3], p[(i + 2) % 3]];
      return Math.abs((a.x - v.x) * (b.x - v.x) + (a.y - v.y) * (b.y - v.y)) < 1;
    });
    expect(square).toBe(true);
  });

  it("a small corner drawn inside a right angle is its mark", () => {
    const p = (tri as Extract<Shape, { type: "poly" }>).pts;
    const v = p.reduce((a, b) => (b.x + b.y > a.x + a.y ? b : a));
    const mark = shapeOf(rough([[v.x - 20, v.y - 1], [v.x - 20, v.y - 22], [v.x, v.y - 22]], 1), [tri]); // prettier-ignore
    expect(mark).toMatchObject({ type: "angle", square: true });
  });

  it("a circle is round and a line from its center starts there", () => {
    const ring = Array.from({ length: 60 }, (_, i) => ({
      x: 300 + 90 * Math.cos(i / 9.2) + 4 * Math.sin(i / 3),
      y: 300 + 84 * Math.sin(i / 9.2) + 4 * Math.cos(i / 2.3),
    }));
    const c = shapeOf(ring, []) as Extract<Shape, { type: "circle" }>;
    expect(c.type).toBe("circle");
    const line = shapeOf(rough([[c.c.x + 5, c.c.y + 4], [c.c.x + c.r - 6, c.c.y - 8]], 1), [c]); // prettier-ignore
    expect(line).toMatchObject({ type: "line" });
    expect((line as Extract<Shape, { type: "line" }>).pts[0]).toEqual(c.c);
  });

  it("leaves letters and numbers alone", () => {
    const h = hand(9);
    for (const t of LINES) for (const s of h.line(t, 0.8)) expect(shapeOf(s.raw, [])).toBeNull();
  });
});

it("scribbling back and forth is a scratching-out; writing is not", () => {
  const zig = rough(
    Array.from({ length: 7 }, (_, i) => [i % 2 ? 160 : 100, 100 + i * 4]),
    0
  );
  expect(scratch(zig)).toBe(true);
  const h = hand(4);
  for (const t of LINES) for (const s of h.line(t, 0.8)) expect(scratch(s.raw)).toBe(false);
});

describe("what is painted", () => {
  const [a, b] = hand().line("x", 0.6);
  const strokes = [a, b].map((s) => ({ id: s.id, points: s.raw }));

  it("a letter goes together, and waits while it is being written", () => {
    const held = dress(strokes, "neat", FIRST_EM, new Set([a.id, b.id]));
    expect(held.paths.get(a.id)).toEqual([a.raw]);
    const done = dress(strokes, "neat", FIRST_EM, new Set());
    expect(done.letterOf(b.id).sort()).toEqual([a.id, b.id].sort());
    expect(done.replaced.get(b.id)).toBe(done.replaced.get(a.id));
  });

  it("glides to its place and ends exactly there", () => {
    const g = new Glide();
    const from = [[{ x: 0, y: 0 }, { x: 10, y: 0 }]]; // prettier-ignore
    const to = drawn({ type: "line", pts: [{ x: 0, y: 20 }, { x: 10, y: 20 }] }); // prettier-ignore
    g.aim(new Map([[1, from]]), 0, true);
    g.aim(new Map([[1, to]]), 0, false);
    expect(g.now(1, 0)[0][0].y).toBeCloseTo(0);
    expect(g.moving(GLIDE_MS / 2)).toBe(true);
    expect(g.now(1, GLIDE_MS)).toBe(to);
  });
});
