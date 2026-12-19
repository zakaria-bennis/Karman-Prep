// frame.yAxisAt "left" and frame.xAxisAt "bottom": an axis and its tick numbers on the window's
// left or bottom edge (a boxed plot, or x = 0 outside the window). Invented frames only.
import { describe, expect, it } from "vitest";
import { planeAxes } from "@/lib/figures/engine/plane-axes";
import type { SceneItem } from "@/lib/figures/engine/scene";
import { FIGURE_SPEC_VERSION, parseFigureSpec, type PlaneFrame } from "@/lib/figures/engine/spec";

type PathItem = Extract<SceneItem, { t: "path" }>;
type TextItem = Extract<SceneItem, { t: "text" }>;
const BOX = { width: 480, height: 360 };

/** A window wholly left of x = 0 that holds y = 0, labeled every 2 on y. */
const WINDOW: PlaneFrame = { x: [-9, -2], y: [-8, 2], step: 1, yLabelStep: 2, yLabel: "y" };

/** The two axis lines' fixed coordinates: the vertical one's x and the horizontal one's y. */
function axisLines(items: SceneItem[]): { x: number; y: number } {
  const out: { x?: number; y?: number } = {};
  for (const a of items.filter((i): i is PathItem => i.t === "path" && i.partId === "axis")) {
    const pts = [...a.d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    if (pts.every((p) => Math.abs(p[0] - pts[0][0]) < 0.01)) out.x = pts[0][0];
    else if (pts.every((p) => Math.abs(p[1] - pts[0][1]) < 0.01)) out.y = pts[0][1];
  }
  if (out.x === undefined || out.y === undefined) throw new Error("axes not found");
  return { x: out.x, y: out.y };
}

/** Tick numbers: the muted texts; y numbers are right-anchored, x numbers centered. */
const numbers = (items: SceneItem[], anchor: "end" | "middle") =>
  items.filter(
    (i): i is TextItem => i.t === "text" && i.role === "ink-muted" && i.anchor === anchor
  );

describe("frame.yAxisAt and frame.xAxisAt", () => {
  it("default: each axis at 0 or the frame edge nearer it", () => {
    const { items, map } = planeAxes(WINDOW, BOX);
    const at = axisLines(items);
    expect(at.x).toBeCloseTo(map.px(-2), 1);
    expect(at.y).toBeCloseTo(map.py(0), 1);
  });

  it('yAxisAt "left" puts the y-axis and its numbers on the left edge', () => {
    const { items, map } = planeAxes({ ...WINDOW, yAxisAt: "left" }, BOX);
    const at = axisLines(items);
    expect(at.x).toBeCloseTo(map.px(-9), 1);
    const ys = numbers(items, "end");
    expect(ys.map((t) => t.text)).toContain("−4");
    for (const t of ys) expect(t.x).toBeLessThan(at.x);
  });

  it('xAxisAt "bottom" puts the x-axis and its numbers on the bottom edge', () => {
    const { items, map } = planeAxes({ ...WINDOW, yAxisAt: "left", xAxisAt: "bottom" }, BOX);
    const at = axisLines(items);
    expect(at.y).toBeCloseTo(map.py(-8), 1);
    const xs = numbers(items, "middle");
    expect(xs.map((t) => t.text)).toContain("−5");
    for (const t of xs) expect(t.y).toBeGreaterThan(at.y);
  });

  it("keeps every label inside the box", () => {
    const { items } = planeAxes({ ...WINDOW, yAxisAt: "left", xAxisAt: "bottom" }, BOX);
    for (const t of items.filter((i): i is TextItem => i.t === "text")) {
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThanOrEqual(BOX.width);
      expect(t.y).toBeLessThanOrEqual(BOX.height);
    }
  });

  it("is refused with a break on the other axis", () => {
    const spec = (frame: PlaneFrame) => ({
      version: FIGURE_SPEC_VERSION,
      type: "plane",
      parts: [],
      labels: [],
      marks: [],
      frame,
    });
    expect(parseFigureSpec(spec({ ...WINDOW, yAxisAt: "left", xAxisAt: "bottom" })).ok).toBe(true);
    expect(parseFigureSpec(spec({ x: [5, 9], y: [0, 4], xBreak: true, yAxisAt: "left" })).ok).toBe(
      false
    );
    expect(
      parseFigureSpec(spec({ x: [0, 4], y: [5, 9], yBreak: true, xAxisAt: "bottom" })).ok
    ).toBe(false);
  });
});
