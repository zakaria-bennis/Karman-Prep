import { describe, expect, it } from "vitest";
import { BAR_LOOKS, barLook } from "@/lib/figures/engine/chart-legend";
import { buildPlane, drawsCircle, planeAxesBox, planeFrame } from "@/lib/figures/engine/plane";
import { planeAxes } from "@/lib/figures/engine/plane-axes";
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";

const BOX = { width: 640, height: 480 };

const plane = (parts: FigureSpec["parts"]): FigureSpec => ({
  version: FIGURE_SPEC_VERSION,
  type: "plane",
  frame: { x: [-7, 4], y: [-5, 5], step: 1 },
  parts,
  labels: [],
  marks: [],
});

describe("a circle on a plane is round", () => {
  it("finds a circle part and a circle graphed as two half-circle functions", () => {
    expect(
      drawsCircle(
        plane([
          { kind: "point", id: "C", x: -2, y: 0 },
          { kind: "circle", id: "c", center: "C", radius: 3 },
        ])
      )
    ).toBe(true);
    expect(
      drawsCircle(plane([{ kind: "function", id: "u", latex: "y=\\sqrt{9-(x+2)^{2}}" }]))
    ).toBe(true);
    expect(drawsCircle(plane([{ kind: "function", id: "f", latex: "y=\\sqrt{x+2}" }]))).toBe(false);
    expect(drawsCircle(plane([{ kind: "function", id: "f", latex: "y=x^2-9" }]))).toBe(false);
  });

  it("draws one unit as long on x as on y when the plane has a circle", () => {
    const spec = plane([
      { kind: "point", id: "C", x: -2, y: 0 },
      { kind: "circle", id: "c", center: "C", radius: 3 },
    ]);
    expect(planeFrame(spec).equalUnits).toBe(true);
    const { map } = planeAxes(planeFrame(spec), planeAxesBox(spec, BOX));
    const ux = map.px(1) - map.px(0);
    const uy = map.py(0) - map.py(1);
    expect(Math.abs(ux - uy)).toBeLessThan(1e-6);
    expect(buildPlane(spec, BOX).issues).toEqual([]);
  });

  it("leaves a plane with no circle as it was", () => {
    const spec = plane([{ kind: "function", id: "f", latex: "y=x" }]);
    expect(planeFrame(spec)).toBe(spec.frame);
  });
});

describe("bar series look different, not only by shade", () => {
  it("gives neighbouring series different patterns or colors", () => {
    expect(BAR_LOOKS.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < BAR_LOOKS.length; i++) {
      const a = barLook(i);
      const b = barLook(i + 1);
      expect(a.fill === b.fill && a.pattern === b.pattern).toBe(false);
    }
  });

  it("keeps a lone series gray and stripes the second", () => {
    expect(barLook(0)).toMatchObject({ fill: "ink-muted" });
    expect(barLook(1)).toMatchObject({ pattern: "hatch" });
  });
});
