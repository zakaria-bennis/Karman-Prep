// Founder, 2026-12-20: graphs read as full lines and curves, the same way in every question.
import { describe, expect, it } from "vitest";
import { choiceLook, choiceScenes } from "@/lib/figures/engine/choices";
import { buildPlane } from "@/lib/figures/engine/plane";
import type { FigureSpec } from "@/lib/figures/engine/spec";
import { sampleSpec } from "../../../../scripts/figures/sample-functions";

const BOX = { width: 320, height: 320 };
const plane = (parts: unknown[], extra: Record<string, unknown> = {}, marks: unknown[] = []) =>
  ({
    version: "figure-spec/1",
    type: "plane",
    frame: { x: [-5, 5], y: [-5, 5], ...extra },
    labels: [],
    marks,
    parts,
  }) as unknown as FigureSpec;
const pt = (id: string, x: number, y: number) => ({ kind: "point", id, x, y });
const paths = (spec: FigureSpec, part: string) =>
  buildPlane(spec, BOX).items.filter((i) => i.t === "path" && i.partId === part);

describe("graphs on a plane", () => {
  it("draws a curve and a line bold, and leaves the axes thin", () => {
    const spec = sampleSpec(
      plane([
        { kind: "function", id: "f", latex: "y=x^2-3" },
        pt("A", 0, 0),
        pt("B", 1, 1),
        { kind: "line", id: "l", from: "A", to: "B" },
      ]),
      BOX
    );
    for (const id of ["f", "l"]) {
      const own = paths(spec, id);
      expect(own.length).toBeGreaterThan(0);
      for (const p of own) expect(p.t === "path" && p.weight).toBe("graph");
    }
    for (const a of paths(spec, "axis")) expect(a.t === "path" && a.weight).toBe("line");
  });

  it("does not draw a dashed asymptote that lies on an axis, and keeps one that does not", () => {
    const spec = plane(
      [
        pt("V1", 0, -1),
        pt("V2", 0, 1),
        { kind: "line", id: "va", from: "V1", to: "V2" },
        pt("H1", 0, 2),
        pt("H2", 1, 2),
        { kind: "line", id: "ha", from: "H1", to: "H2" },
      ],
      {},
      [{ kind: "hidden_dashed", on: ["va", "ha"] }]
    );
    expect(paths(spec, "va")).toHaveLength(0);
    expect(paths(spec, "ha")).toHaveLength(1);
  });
});

describe("answer graphs that keep their own scale", () => {
  const choice = (lo: number, ownScale: boolean) =>
    sampleSpec(
      plane([{ kind: "function", id: "f", latex: `y=${lo + 1}` }], {
        y: [lo, lo + 3],
        ...(ownScale ? { ownScale: true } : {}),
      }),
      BOX
    );
  it("draws each choice in its own window when every choice sets ownScale", () => {
    const scenes = choiceScenes([choice(0, true), choice(10, true)]);
    expect(scenes.every((s) => s !== null)).toBe(true);
    const first = scenes[0]![0].description;
    const second = scenes[1]![0].description;
    expect(first).toContain("y from 0 to 3");
    expect(second).toContain("y from 10 to 13");
  });
});

describe("the answer-choice look (founder, 2026-12-20)", () => {
  it("axes run on with arrows, no x or y letters, one 0, smaller point labels", () => {
    const look = choiceLook({ x: [-4, 4], y: [-4, 4], originLabel: "both", xLabel: "x" });
    expect(look.arrows).toBe("both");
    expect(look.xLabel).toBe("");
    expect(look.yLabel).toBe("");
    expect(look.originLabel).toBe(true);
    expect(look.pointLabelSize).toBeLessThan(15);
    // A title with units stays.
    expect(choiceLook({ x: [0, 1], y: [0, 1], xLabel: "time (s)" }).xLabel).toBe("time (s)");
  });
});
