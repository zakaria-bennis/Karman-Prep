import { describe, expect, it } from "vitest";
import { buildScene } from "@/lib/figures/engine/index";
import { checkSpec } from "@/lib/figures/engine/checks";
import { textWidth } from "@/lib/figures/engine/labels";
import { HOUSE } from "@/lib/figures/engine/house";
import { MIN_GAP, relayoutNotToScale, tightestGap } from "@/lib/figures/engine/not-to-scale";
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";

// Invented figures only (the repository is public). The founder's fault (2026-12-09): a short
// side of 2 and a long side of 30 on one line, drawn true to their numbers, crushed the small
// right triangle at the tip so its point, side label and right-angle mark piled up.

type Pt = [number, number];

/** Triangle PRT, right angle at R, with Q on PR and S on PT, QS perpendicular to PR. */
function tipTriangle(notToScale: boolean | "figures" = true): FigureSpec {
  const short = 20;
  const long = 300;
  const drop = 200;
  const sy = (short / (short + long)) * drop;
  return {
    version: FIGURE_SPEC_VERSION,
    type: "geometry2d",
    notToScale,
    parts: [
      { kind: "point", id: "P", x: 0, y: 0 },
      { kind: "point", id: "Q", x: short, y: 0 },
      { kind: "point", id: "R", x: short + long, y: 0 },
      { kind: "point", id: "S", x: short, y: sy, on: ["PT"] },
      { kind: "point", id: "T", x: short + long, y: drop },
      { kind: "segment", id: "PQ", from: "P", to: "Q" },
      { kind: "segment", id: "QR", from: "Q", to: "R" },
      { kind: "segment", id: "RT", from: "R", to: "T" },
      { kind: "segment", id: "PT", from: "P", to: "T" },
      { kind: "segment", id: "QS", from: "Q", to: "S" },
      { kind: "segment", id: "PS", from: "P", to: "S" },
      { kind: "angle", id: "angQ", vertex: "Q", from: "P", to: "S" },
      { kind: "angle", id: "angR", vertex: "R", from: "P", to: "T" },
    ],
    labels: [
      { on: "P", text: "P" },
      { on: "Q", text: "Q" },
      { on: "R", text: "R" },
      { on: "S", text: "S" },
      { on: "T", text: "T" },
      { on: "PQ", text: "2" },
      { on: "QR", text: "30" },
      { on: "PS", text: "√13" },
    ],
    marks: [
      { kind: "right_angle", on: ["angQ"] },
      { kind: "right_angle", on: ["angR"] },
    ],
  };
}

const pointsOf = (spec: FigureSpec) =>
  new Map(
    spec.parts.flatMap((p) => (p.kind === "point" ? [[p.id, [p.x, p.y] as Pt] as const] : []))
  );

const angleAt = (pts: Map<string, Pt>, v: string, a: string, b: string) => {
  const [vx, vy] = pts.get(v)!;
  const [ax, ay] = pts.get(a)!;
  const [bx, by] = pts.get(b)!;
  const u = [ax - vx, ay - vy];
  const w = [bx - vx, by - vy];
  const cos = (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(w[0], w[1]));
  return (Math.acos(cos) * 180) / Math.PI;
};

/** The label boxes of a scene, in px (text is centered on x when anchored in the middle). */
function labelBoxes(spec: FigureSpec) {
  const scene = buildScene(spec, { width: 400, height: 300 });
  return scene.items.flatMap((i) => {
    if (i.t !== "text" || !i.partId) return [];
    const w = textWidth(i.text);
    const x0 = i.anchor === "middle" ? i.x - w / 2 : i.anchor === "end" ? i.x - w : i.x;
    return [{ text: i.text, x0, x1: x0 + w, y0: i.y - HOUSE.font, y1: i.y }];
  });
}

describe("not-to-scale relayout", () => {
  it("spreads a crowded line so no gap is under the minimum", () => {
    const spec = tipTriangle();
    expect(tightestGap(spec)).toBeLessThan(0.1);
    const next = relayoutNotToScale(spec);
    expect(tightestGap(next)).toBeGreaterThanOrEqual(MIN_GAP - 0.03);
  });

  it("keeps every right angle, every label and the order of points", () => {
    const spec = tipTriangle();
    const next = relayoutNotToScale(spec);
    const pts = pointsOf(next);
    expect(angleAt(pts, "Q", "P", "S")).toBeCloseTo(90, 0);
    expect(angleAt(pts, "R", "P", "T")).toBeCloseTo(90, 0);
    // P, Q, R still left to right on one line; S still between P and T.
    const x = (id: string) => pts.get(id)![0];
    expect(x("P")).toBeLessThan(x("Q"));
    expect(x("Q")).toBeLessThan(x("R"));
    expect(x("P")).toBeLessThan(x("S"));
    expect(x("S")).toBeLessThan(x("T"));
    expect(next.labels).toEqual(spec.labels);
    expect(next.marks).toEqual(spec.marks);
    expect(
      checkSpec(
        next,
        spec.labels.map((l) => l.text)
      )
    ).toEqual([
      expect.objectContaining({ code: "missing_label" }), // only the printed note itself
    ]);
  });

  it("draws the tip's labels apart: no two label boxes touch", () => {
    const boxes = labelBoxes(tipTriangle());
    for (const a of boxes)
      for (const b of boxes) {
        if (a === b) continue;
        const apart = a.x1 + 2 <= b.x0 || b.x1 + 2 <= a.x0 || a.y1 + 2 <= b.y0 || b.y1 + 2 <= a.y0;
        expect(apart, `${a.text} and ${b.text}`).toBe(true);
      }
  });

  it("leaves a figure drawn to scale exactly as traced", () => {
    const spec = tipTriangle(false);
    expect(relayoutNotToScale(spec)).toBe(spec);
    const scene = buildScene(spec, { width: 400, height: 300 });
    const q = scene.points!.Q;
    const p = scene.points!.P;
    const r = scene.points!.R;
    expect((q[0] - p[0]) / (r[0] - p[0])).toBeCloseTo(20 / 320, 3);
  });

  it("leaves a figure with a circle alone", () => {
    const spec = tipTriangle();
    const withCircle: FigureSpec = {
      ...spec,
      parts: [...spec.parts, { kind: "circle", id: "c", center: "R", through: "T" }],
    };
    expect(relayoutNotToScale(withCircle)).toBe(withCircle);
  });

  it("gives up rather than break a right angle it cannot keep", () => {
    // Q's right angle points at a fixed point off the line: spreading Q would turn it.
    const spec: FigureSpec = {
      version: FIGURE_SPEC_VERSION,
      type: "geometry2d",
      notToScale: true,
      parts: [
        { kind: "point", id: "A", x: 0, y: 0 },
        { kind: "point", id: "B", x: 10, y: 0 },
        { kind: "point", id: "C", x: 300, y: 0 },
        { kind: "point", id: "D", x: 10, y: 100 },
        { kind: "point", id: "E", x: 0, y: 100 },
        { kind: "segment", id: "AC", from: "A", to: "C" },
        { kind: "segment", id: "BD", from: "B", to: "D" },
        { kind: "segment", id: "AE", from: "A", to: "E" },
        { kind: "segment", id: "DE", from: "D", to: "E" },
        { kind: "angle", id: "aB", vertex: "B", from: "C", to: "D" },
        { kind: "angle", id: "aA", vertex: "A", from: "B", to: "E" },
        { kind: "angle", id: "aE", vertex: "E", from: "A", to: "D" },
      ],
      labels: [],
      marks: [
        { kind: "right_angle", on: ["aB"] },
        { kind: "right_angle", on: ["aA"] },
        { kind: "right_angle", on: ["aE"] },
      ],
    };
    const next = relayoutNotToScale(spec);
    const pts = pointsOf(next);
    for (const [v, a, b] of [
      ["B", "C", "D"],
      ["A", "B", "E"],
      ["E", "A", "D"],
    ])
      expect(angleAt(pts, v, a, b)).toBeCloseTo(90, 0);
  });
});
