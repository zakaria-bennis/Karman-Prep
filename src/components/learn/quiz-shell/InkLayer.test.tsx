// @vitest-environment jsdom
// A finger writing on a phone (founder, 2026-12-10, on his iPhone: "touch when writing on mobile
// sometimes just doesn't register, especially if I write gentler"). These strokes are fed to the
// pencil the way iPhone Safari sends them, and each must leave a stroke.
import { readFileSync } from "node:fs";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";
import type { RoutingState } from "@/lib/quiz/ink/routing";
import type { InkOp } from "@/lib/quiz/ink/types";
import { InkLayer } from "./InkLayer";
import { PencilContext, type PencilContextValue } from "./pencil-context";

// iPhone Safari gives a finger's PointerEvent width and height as twice UIKit's touch radius
// (WebKit, PointerEventIOS.cpp: m_width(2 * radiusX)), and the radius comes in steps of about
// 5.2 pt: 20.9 for a light touch and 31.3 for a firm one are typical.
const LIGHT = 2 * 20.89;
const FIRM = 2 * 31.34;

function Pane({ apply }: { apply: (op: InkOp) => void }) {
  const routing = useRef<RoutingState>({
    pencilOn: true,
    penSeen: false,
    activePenId: null,
    screenReaderTouch: false,
  });
  const value: PencilContextValue = {
    pencilOn: true,
    tool: "pen",
    pen: 1,
    routing,
    ink: { strokes: [] },
    apply,
    undo: () => {},
    offerPick: () => {},
    allowPick: false,
    setDrawing: () => {},
  };
  return (
    <PencilContext.Provider value={value}>
      <div data-quiz-pane="question">
        <p data-ink-block="stem">What is the value of x?</p>
        <InkLayer pane="question" />
      </div>
    </PencilContext.Provider>
  );
}

type Touch = {
  width?: number;
  pressure?: number;
  pointerType?: "touch" | "pen" | "mouse";
  id?: number;
};
let serial = 1;
let clock = 0;

function send(target: Element, type: string, x: number, y: number, t: Touch, at: number) {
  const e = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: t.id ?? serial,
    pointerType: t.pointerType ?? "touch",
    isPrimary: true,
    clientX: x,
    clientY: y,
    width: t.width ?? LIGHT,
    height: t.width ?? LIGHT,
    pressure: t.pressure ?? 0,
    buttons: type === "pointerup" || type === "pointercancel" ? 0 : 1,
  });
  Object.defineProperty(e, "timeStamp", { value: at });
  act(() => {
    target.dispatchEvent(e);
  });
}

/** One finger down at the first point, through each next point (`gap` ms apart), then lifted. */
function stroke(
  target: Element,
  points: [number, number][],
  t: Touch = {},
  { gap = 16, end = "pointerup" }: { gap?: number; end?: "pointerup" | "pointercancel" } = {}
) {
  const id = serial++;
  const touch = { ...t, id };
  send(target, "pointerdown", ...points[0], touch, (clock += 1000));
  for (const p of points.slice(1)) send(target, "pointermove", ...p, touch, (clock += gap));
  send(target, end, ...points.at(-1)!, touch, (clock += gap));
}

const across = (from: number, to: number, step: number): [number, number][] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => [from + i * step, 20]);

let added: InkOp[];
let stem: Element;

beforeEach(() => {
  // jsdom has no canvas; the pencil only needs one that takes its calls
  const ctx = new Proxy({}, { get: () => () => {} });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => ctx as unknown as CanvasRenderingContext2D
  );
  added = [];
  const view = render(<Pane apply={(op) => added.push(op)} />);
  stem = view.container.querySelector("[data-ink-block]")!;
});
afterEach(() => vi.restoreAllMocks());

const strokes = () => added.filter((op) => op.kind === "add");

describe("a finger on a phone", () => {
  it("a light touch, as an iPhone measures it, draws", () => {
    stroke(stem, across(10, 90, 10), { width: LIGHT });
    expect(strokes()).toHaveLength(1);
  });

  it("a firm touch draws too", () => {
    stroke(stem, across(10, 90, 10), { width: FIRM });
    expect(strokes()).toHaveLength(1);
  });

  it("no pressure at all (pressure 0 or 0.01) still draws", () => {
    stroke(stem, across(10, 90, 10), { pressure: 0 });
    stroke(stem, across(10, 90, 10), { pressure: 0.01 });
    expect(strokes()).toHaveLength(2);
  });

  it("a slow stroke of small steps draws", () => {
    stroke(stem, across(10, 40, 1), {}, { gap: 40 });
    expect(strokes()).toHaveLength(1);
    const op = strokes()[0];
    expect(op.kind === "add" && op.stroke.points.length).toBeGreaterThan(1);
  });

  it("a short mark draws", () => {
    stroke(stem, across(10, 18, 2));
    expect(strokes()).toHaveLength(1);
  });

  it("a stroke the browser cancels halfway keeps what was drawn", () => {
    stroke(stem, across(10, 90, 10), {}, { end: "pointercancel" });
    expect(strokes()).toHaveLength(1);
  });

  it("a quick still tap is still a tap, not ink", () => {
    stroke(stem, [
      [10, 20],
      [11, 20],
    ]);
    stroke(stem, [[10, 20]], {}, { end: "pointercancel" });
    expect(strokes()).toHaveLength(0);
  });

  it("a whole palm does not draw", () => {
    stroke(stem, across(10, 90, 10), { width: 480 });
    expect(strokes()).toHaveLength(0);
  });

  it("a pen with no pressure reading draws", () => {
    stroke(stem, across(10, 90, 10), { pointerType: "pen", pressure: 0, width: 1 });
    expect(strokes()).toHaveLength(1);
  });
});

describe("squaring up", () => {
  const corners = [
    [100, 300],
    [280, 296],
    [284, 90],
    [104, 294],
  ];
  const triangle = corners.slice(1).flatMap(([x, y], i) => {
    const [a, b] = corners[i];
    return Array.from({ length: 20 }, (_, k): [number, number] => [
      a + ((x - a) * k) / 19,
      b + ((y - b) * k) / 19,
    ]);
  });
  const shapeOfLast = () => {
    const op = strokes().at(-1);
    return op?.kind === "add" ? op.stroke.shape : null;
  };

  it("a triangle drawn and let go stays as drawn: nothing changes without the hold", () => {
    stroke(stem, triangle, { pointerType: "mouse", width: 1 });
    expect(strokes()).toHaveLength(1);
    expect(shapeOfLast()).toBeUndefined();
  });

  it("drawn and held still, it is squared up", () => {
    vi.useFakeTimers();
    const mouse: Touch = { pointerType: "mouse", width: 1 };
    const [first, ...rest] = triangle;
    send(stem, "pointerdown", ...first, mouse, 0);
    rest.forEach(([x, y], i) => send(stem, "pointermove", x, y, mouse, (i + 1) * 10));
    vi.advanceTimersByTime(600);
    send(stem, "pointerup", ...rest.at(-1)!, mouse, 1300);
    vi.useRealTimers();
    expect(shapeOfLast()).toMatchObject({ type: "poly", closed: true });
  });

  it("the mouse is held once it draws, never for a click on an answer", () => {
    const held = vi.fn();
    const pane = stem.closest("[data-quiz-pane]") as HTMLElement;
    pane.setPointerCapture = held;
    stroke(stem, [[10, 20]], { pointerType: "mouse", width: 1 });
    expect(held).not.toHaveBeenCalled();
    stroke(stem, across(10, 90, 10), { pointerType: "mouse", width: 1 });
    expect(held).toHaveBeenCalled();
  });
});

it("keeps every stroke inside its pane, while the panes move too", () => {
  const css = readFileSync("src/components/learn/quiz-shell/ink.module.css", "utf8");
  expect(css.match(/\.layer \{[^}]*\}/)?.[0]).toContain("overflow: hidden");
});
