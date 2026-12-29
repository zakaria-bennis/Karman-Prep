import { describe, expect, it } from "vitest";
import { toAnchored, toPane, type AnchorLayout } from "./anchor";
import type { InkStroke } from "./types";

const layoutWith = (over: Partial<AnchorLayout> = {}): AnchorLayout => ({
  figure: () => null,
  char: () => ({ left: 100, top: 40, em: 16 }),
  choice: () => null,
  block: () => null,
  ...over,
});
const stroke = (anchored: ReturnType<typeof toAnchored>): InkStroke => ({
  id: 1,
  pen: 1,
  ...anchored,
});
const screen = [
  { x: 110, y: 50 },
  { x: 150, y: 70 },
];

describe("anchoring", () => {
  it("round-trips text ink in place", () => {
    const layout = layoutWith();
    const placed = toPane(
      stroke(toAnchored({ kind: "text", blockId: "p", charOffset: 12 }, layout, screen)),
      layout
    )!;
    placed.forEach((p, i) => {
      expect(p.x).toBeCloseTo(screen[i].x, 2);
      expect(p.y).toBeCloseTo(screen[i].y, 2);
    });
  });
  it("moves with its character when text rewraps", () => {
    const s = stroke(
      toAnchored({ kind: "text", blockId: "p", charOffset: 12 }, layoutWith(), screen)
    );
    const placed = toPane(s, layoutWith({ char: () => ({ left: 20, top: 200, em: 16 }) }))!;
    expect(placed[0]).toEqual({ x: 30, y: 210 });
    expect(placed[1]).toEqual({ x: 70, y: 230 });
  });
  it("scales with text size", () => {
    const s = stroke(
      toAnchored({ kind: "text", blockId: "p", charOffset: 12 }, layoutWith(), screen)
    );
    const placed = toPane(s, layoutWith({ char: () => ({ left: 100, top: 40, em: 24 }) }))!;
    expect(placed[1].x).toBeCloseTo(100 + 50 * 1.5, 5);
    expect(placed[1].y).toBeCloseTo(40 + 30 * 1.5, 5);
  });
  it("maps figure ink through the figure's scale", () => {
    const fig = { left: 0, top: 0, scaleX: 2, scaleY: 2 };
    const s = stroke(
      toAnchored({ kind: "figure", figureId: "f" }, layoutWith({ figure: () => fig }), [
        { x: 40, y: 20 },
      ])
    );
    expect(s.points[0]).toMatchObject({ x: 20, y: 10 });
    const placed = toPane(
      s,
      layoutWith({ figure: () => ({ left: 10, top: 10, scaleX: 3, scaleY: 3 }) })
    )!;
    expect(placed[0]).toEqual({ x: 70, y: 40 });
  });
  it("keeps pressure on stored points", () => {
    const s = stroke(
      toAnchored({ kind: "text", blockId: "p", charOffset: 1 }, layoutWith(), [
        { x: 100, y: 40, p: 0.7 },
      ])
    );
    expect(s.points[0].p).toBe(0.7);
  });
  it("keeps a stroke whose character cannot be found against its block", () => {
    // the founder's pencil "would not draw" (2026-12-09): a stroke begun past the end of the text
    // was stored against nothing, and vanished on lift
    const layout = layoutWith({
      char: () => null,
      block: (id) => (id === "stem" ? { left: 10, top: 20, em: 16 } : null),
    });
    const s = stroke(toAnchored({ kind: "text", blockId: "stem", charOffset: 93 }, layout, screen));
    expect(s.anchor).toEqual({ kind: "block", blockId: "stem" });
    const placed = toPane(s, layout)!;
    placed.forEach((p, i) => {
      expect(p.x).toBeCloseTo(screen[i].x, 5);
      expect(p.y).toBeCloseTo(screen[i].y, 5);
    });
  });
  it("falls back to the pane when neither the character nor its block can be found", () => {
    const pane = { kind: "block", blockId: "__pane:question" } as const;
    const layout = layoutWith({
      char: () => null,
      block: (id) => (id === pane.blockId ? { left: 0, top: 0, em: 16 } : null),
    });
    const s = stroke(
      toAnchored({ kind: "text", blockId: "gone", charOffset: 1 }, layout, screen, pane)
    );
    expect(s.anchor).toEqual(pane);
    expect(toPane(s, layout)![0]).toEqual(screen[0]);
  });
  it("keeps what the pointer began on whenever it can be found", () => {
    const pane = { kind: "block", blockId: "__pane:question" } as const;
    const hit = { kind: "text", blockId: "p", charOffset: 12 } as const;
    expect(toAnchored(hit, layoutWith(), screen, pane).anchor).toEqual(hit);
  });
  it("returns null when the anchor no longer resolves", () => {
    const s = stroke(
      toAnchored(
        { kind: "choice", letter: "C" },
        layoutWith({ choice: () => ({ left: 0, top: 0, em: 16 }) }),
        screen
      )
    );
    expect(toPane(s, layoutWith())).toBeNull();
  });
});

describe("a pane that narrows", () => {
  const at = (x: number[], width: number, wide = 640) =>
    toPane(
      {
        id: 1,
        pen: 1,
        anchor: { kind: "block", blockId: "p" },
        points: x.map((n) => ({ x: n, y: 100 })),
        wide,
      },
      layoutWith({ block: () => ({ left: 0, top: 0, em: 1 }), width })
    )!.map((p) => Math.round(p.x));
  it("leaves ink alone while there is room for it", () => {
    expect(at([40, 600], 640)).toEqual([40, 600]);
    expect(at([40, 300], 384)).toEqual([40, 300]);
  });
  it("makes a long line shorter from where it begins", () => {
    expect(at([40, 600], 384)).toEqual([40, 370]);
  });
  it("brings in a mark that would be out of sight", () => {
    expect(at([500, 620], 384)).toEqual([250, 370]);
  });
  it("draws an old stroke, kept without the pane's width, where it always was", () => {
    expect(at([500, 620], 384, 0)).toEqual([500, 620]);
  });
});
