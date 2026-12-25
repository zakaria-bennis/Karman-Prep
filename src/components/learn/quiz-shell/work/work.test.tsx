// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { InkOp, InkStroke } from "@/lib/quiz/ink/types";
import type { Judged } from "@/lib/quiz/check-work/pieces";
import { erasedOf, layoutOf } from "./picture";
import { fromTyped, toTyped } from "@/lib/quiz/check-work/typed-line";
import { YourWork } from "./YourWork";
import type { WorkCheck, WorkDone } from "./work-state";

afterEach(cleanup);

const stroke = (id: number): InkStroke => ({
  id,
  pen: 1,
  anchor: { kind: "block", blockId: "stem" },
  points: [{ x: 0, y: 0 }],
});

describe("the picture", () => {
  it("knows what was erased, cleared or undone, and not what was put back", () => {
    const undo: InkOp[] = [
      { kind: "add", stroke: stroke(1) },
      { kind: "erase", removed: [stroke(1), stroke(2)] },
      { kind: "clear", removed: [stroke(3)] },
    ];
    const redo: InkOp[] = [{ kind: "add", stroke: stroke(4) }];
    expect(
      erasedOf({ ink: { strokes: [stroke(2)] }, undo, redo, undone: [stroke(5)] }).map((s) => s.id)
    ).toEqual([1, 3, 4, 5]);
  });

  it("is nothing when nothing is written, and never larger than the reader needs", () => {
    expect(layoutOf({ now: [], erased: [], figure: [[{ x: 1, y: 1 }]], labels: [] })).toBeNull();
    const l = layoutOf({
      now: [
        [
          { x: 0, y: 0 },
          { x: 4000, y: 3000 },
        ],
      ],
      erased: [
        [
          { x: 0, y: 0 },
          { x: 90, y: 20 },
        ],
      ],
      figure: [],
      labels: [],
    })!;
    expect(l.w * l.scale).toBeLessThanOrEqual(1100);
    expect(l.h * l.scale).toBeLessThanOrEqual(1400);
    expect(l.upper).toBeGreaterThan(0);
  });
});

describe("a line typed to put it right", () => {
  it.each([
    ["\\frac{x+1}{2}=\\sqrt{16}", "(x+1)/2=sqrt(16)"],
    ["x^{2}+3\\cdot 4\\le 10", "x^2+3*4<=10"],
    ["\\angle ABC=40", "angle ABC=40"],
    ["2^{10}", "2^(10)"],
  ])("%s reads as %s", (latex, typed) => expect(toTyped(latex)).toBe(typed));
  it.each([
    ["3/4=x", "\\frac{3}{4}=x"],
    ["sqrt(x+1) >= 2", "\\sqrt{x+1} \\ge  2"],
    ["x^(10)", "x^{10}"],
    ["angle ABC=40", "\\angle ABC=40"],
  ])("%s is understood", (typed, latex) => expect(fromTyped(typed)).toBe(latex));
});

const done = (pieces: Judged[], more: Partial<WorkDone> = {}): WorkDone => ({
  ok: true,
  found: { pieces, point: null },
  read: pieces.filter((p) => p.from === "writing").map(({ math, from }) => ({ math, from })),
  drawing: null,
  unread: null,
  urgent: null,
  ...more,
});
const show = (work: Partial<WorkCheck>) => {
  const all: WorkCheck = { state: "done", done: null, check: vi.fn(), correct: vi.fn(), ...work };
  const { container } = render(<YourWork work={all} explained />);
  return { ...all, text: () => container.textContent ?? "" };
};
const WORK: Judged[] = [
  { math: "4x-6=22", from: "writing", is: "right" },
  {
    math: "4x=16",
    from: "writing",
    is: "wrong",
    should: { left: "4x", right: "28" },
    say: "Add 6 to both sides.",
  },
  { math: "x=4", from: "writing", is: "after" },
  { math: "22-6", from: "deleted", is: "unsure" },
];

describe("Your work", () => {
  it("is one button until it is asked for", () => {
    const w = show({ state: "idle" });
    fireEvent.click(screen.getByRole("button", { name: "Check my work" }));
    expect(w.check).toHaveBeenCalledOnce();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("says where it went wrong, what came from it, and where a line was found", () => {
    const { text } = show({ done: done(WORK) });
    expect(text()).not.toContain("Check my work");
    expect(text()).toContain("Add 6 to both sides.");
    expect(text()).toContain("Comes from");
    expect(text()).toContain("Calculator, deleted");
    expect(text()).not.toContain("couldn’t find");
  });

  it("never points at a line when it is not sure", () => {
    const { text } = show({ done: done([{ math: "16", from: "writing", is: "unsure" }]) });
    expect(text()).toContain("We couldn’t find the mistake in your work.");
  });

  it("a line read wrong is tapped and put right; the calculator's lines are not read, so they are not", () => {
    const w = show({ done: done(WORK) });
    fireEvent.click(screen.getAllByRole("listitem")[1].querySelector("button")!);
    const field = screen.getByLabelText("What you wrote");
    expect(field).toHaveProperty("value", "4x=16");
    fireEvent.change(field, { target: { value: "4x=28" } });
    fireEvent.submit(field.closest("form")!);
    expect(w.correct).toHaveBeenCalledWith([
      { math: "4x-6=22", from: "writing" },
      { math: "4x=28", from: "writing" },
      { math: "x=4", from: "writing" },
    ]);
    expect(screen.getAllByRole("listitem")[3].querySelector("button")).toBeNull();
  });

  it("the wrong point on a graph; a day used up; danger before anything else", () => {
    const read = "the x-coordinate of the vertex";
    const asked = "the y-coordinate of the vertex";
    expect(
      show({ done: done([], { found: { pieces: [], point: { read, asked } } }) }).text()
    ).toMatch(
      /Your answer is the .*x.*-coordinate of the vertex\. The question asks for the .*y.*-coordinate/
    );
    cleanup();
    expect(show({ done: done([], { unread: "limit" }) }).text()).toContain("used today's");
    cleanup();
    const t = show({ done: done(WORK, { urgent: "Call or text 988." }) }).text();
    expect(t).toContain("988");
    expect(t).not.toContain("Add 6");
  });
});
