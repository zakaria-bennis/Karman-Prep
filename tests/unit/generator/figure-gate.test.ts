import { describe, expect, it } from "vitest";
import { figureGate, numbersIn } from "../../../scripts/generator/figure-gate";

// An invented figure (no real question): a line t crossing line p at P, with two angles at P.
const fig = (o: {
  t1?: [number, number];
  t2?: [number, number];
  a?: string;
  b?: string;
  notToScale?: boolean;
}) => ({
  type: "geometry2d",
  version: "figure-spec/1",
  notToScale: o.notToScale ?? true,
  marks: [],
  parts: [
    { kind: "point", id: "p1", x: 60, y: 200 },
    { kind: "point", id: "p2", x: 360, y: 200 },
    { kind: "point", id: "t1", x: o.t1?.[0] ?? 110, y: o.t1?.[1] ?? 60 },
    { kind: "point", id: "t2", x: o.t2?.[0] ?? 290, y: o.t2?.[1] ?? 340 },
    { kind: "point", id: "P", x: 200, y: 200, on: ["t", "p"] },
    { kind: "segment", id: "t", from: "t1", to: "t2" },
    { kind: "segment", id: "p", from: "p1", to: "p2" },
    { kind: "angle", id: "ax", vertex: "P", from: "p1", to: "t1" },
    { kind: "angle", id: "ak", vertex: "P", from: "p2", to: "t1" },
  ],
  labels: [
    { on: "ax", text: o.a ?? "x°" },
    { on: "ak", text: o.b ?? "123°" },
  ],
});
// the source: the angle at P from p2 to t1 is drawn near 123 degrees
const source = {
  text: "In the figure, line t crosses line p. What is the value of x?",
  spec: fig({}),
};
const check = (text: string, spec: unknown) =>
  figureGate({ text, spec, sourceText: source.text, sourceSpec: source.spec });

describe("figureGate", () => {
  it("reads numbers", () => {
    expect(numbersIn("x° and 72° and 3.50")).toEqual(["72", "3.5"]);
  });
  it("passes a figure moved to fit its new numbers", () => {
    const v = fig({ t1: [150, 60], t2: [250, 340], b: "110°" });
    expect(check("If the marked angle is 110 degrees, what is x?", v)).toEqual([]);
  });
  it("refuses the source's coordinates with only a label changed", () => {
    const v = fig({ b: "119°" });
    expect(check("If the marked angle is 119 degrees, what is x?", v)).toContain(
      "keeps the source's exact coordinates"
    );
  });
  it("refuses a mirror of the source with the same numbers", () => {
    const mirrored = {
      ...source.spec,
      parts: source.spec.parts.map((p) =>
        "x" in p && typeof p.x === "number" ? { ...p, x: 420 - p.x } : p
      ),
    };
    expect(check(source.text, mirrored).join()).toMatch(/mirror left-right with the same numbers/);
  });
  it("allows the source's count of figure-only numbers, and no more", () => {
    const one = fig({ t1: [150, 60], t2: [250, 340], b: "110°" });
    expect(check("What is the value of x?", one)).toEqual([]);
    const two = fig({ t1: [150, 60], t2: [250, 340], a: "70°", b: "110°" });
    expect(check("What is the value of x?", two).join()).toMatch(/2 numbers the text does not/);
  });
  it("refuses an angle drawn far from its label, and a changed notToScale", () => {
    const v = fig({ t1: [150, 60], t2: [250, 340], b: "150°" });
    expect(check("If the marked angle is 150 degrees, what is x?", v).join()).toMatch(
      /angle ak labeled 150 is drawn at/
    );
    const scaled = fig({ t1: [150, 60], t2: [250, 340], b: "110°", notToScale: false });
    expect(check("If the marked angle is 110 degrees, what is x?", scaled).join()).toMatch(
      /notToScale false/
    );
  });
  it("refuses a point that is no longer on its line", () => {
    const v = fig({ t1: [150, 60], t2: [250, 340], b: "110°" });
    const off = {
      ...v,
      parts: v.parts.map((p) => (p.id === "P" ? { ...p, y: 230 } : p)),
    };
    expect(check("If the marked angle is 110 degrees, what is x?", off).join()).toMatch(
      /point P is not on/
    );
  });
  it("refuses scatter points shifted by a constant, or a different count", () => {
    const sc = (values: [number, number][]) => ({
      type: "scatter",
      version: "figure-spec/1",
      frame: { x: [0, 10], y: [0, 10], step: 1 },
      marks: [],
      labels: [],
      parts: [{ id: "s1", kind: "series", seriesKind: "scatter", values }],
    });
    const base: [number, number][] = [
      [1, 2],
      [3, 3],
      [5, 5],
      [7, 6],
    ];
    const g = (values: [number, number][]) =>
      figureGate({ text: "t", spec: sc(values), sourceText: "t", sourceSpec: sc(base) });
    expect(g(base.map(([x, y]) => [x, y + 1])).join()).toMatch(/shifted by a constant/);
    expect(g(base.slice(1)).join()).toMatch(/3 points, the source has 4/);
    expect(
      g([
        [1, 2.5],
        [3, 2.8],
        [5, 5.6],
        [7, 6.1],
      ])
    ).toEqual([]);
  });
});
