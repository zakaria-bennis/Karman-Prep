// @vitest-environment jsdom
// Two graphs side by side (founder, 2026-12-09: two histograms, "Data Set A" and "Data Set B",
// stacked so tall that only one fit on a laptop; "I should be able to see dataset A and dataset
// B together... cutting that width in half"). Invented data only (the repository is public).
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SpecFigure, {
  PAIR_MIN_WIDTH,
  pairBox,
  sideBySide,
} from "@/components/learn/figures/SpecFigure";
import { checkSpec } from "@/lib/figures/engine/checks";
import { HOUSE } from "@/lib/figures/engine/house";
import { buildScene } from "@/lib/figures/engine/index";
import { FIGURE_SPEC_VERSION, type FigureSpec } from "@/lib/figures/engine/spec";

vi.mock("@/components/calculator/bridge-context", async (original) => ({
  ...(await original<typeof import("@/components/calculator/bridge-context")>()),
}));

const histogram = (title: string, counts: number[]): FigureSpec => ({
  version: FIGURE_SPEC_VERSION,
  type: "histogram",
  title,
  parts: [{ kind: "series", id: "h", values: counts.map((c, i) => [i, c]) }],
  frame: {
    x: [0, counts.length],
    y: [0, 10],
    step: 1,
    yStep: 2,
    xLabel: "Number of pets",
    yLabel: "Frequency",
  },
  labels: [],
  marks: [],
});

const SET_A = histogram("Data Set A", [2, 6, 8, 4, 1]);
const SET_B = histogram("Data Set B", [5, 3, 2, 7, 9]);

/**
 * A ResizeObserver that reports `width` for a figure list and its column's width for a figure,
 * as the layout stands; `resize()` reports again, as a browser does when the layout changes.
 */
function observeWidth(width: number) {
  const watched: { el: Element; cb: ResizeObserverCallback }[] = [];
  const report = ({ el, cb }: (typeof watched)[number]) => {
    const pair = el.parentElement?.getAttribute("data-figure-stack") === "pair";
    const w = el.hasAttribute("data-figure-stack") ? width : pair ? (width - 16) / 2 : width;
    cb([{ contentRect: { width: w } } as ResizeObserverEntry], {} as ResizeObserver);
  };
  class FakeObserver {
    constructor(private cb: ResizeObserverCallback) {}
    observe(el: Element) {
      const w = { el, cb: this.cb };
      watched.push(w);
      report(w);
    }
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal("ResizeObserver", FakeObserver);
  return { resize: () => watched.forEach(report) };
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => vi.unstubAllGlobals());

describe("two graphs side by side", () => {
  it("pairs two graphs or two drawn shapes only when both fit, never tables", () => {
    const fits = 2 * PAIR_MIN_WIDTH + 16;
    expect(sideBySide(["histogram", "histogram"], fits)).toBe(true);
    expect(sideBySide(["dot_plot", "plane"], fits)).toBe(true);
    expect(sideBySide(["histogram", "histogram"], fits - 1)).toBe(false);
    expect(sideBySide(["histogram", "histogram"], null)).toBe(false);
    expect(sideBySide(["table", "histogram"], fits)).toBe(false);
    // founder, 2026-12-20: two triangles sit side by side
    expect(sideBySide(["geometry2d", "geometry2d"], fits)).toBe(true);
    expect(sideBySide(["geometry2d", "histogram"], fits)).toBe(false);
    expect(sideBySide(["histogram", "histogram", "histogram"], 2000)).toBe(false);
  });

  it("at laptop width the two histograms share a row, each half as wide", async () => {
    const layout = observeWidth(600);
    const { container } = render(
      <SpecFigure spec={[SET_A, SET_B]} alt="Two histograms" maxHeightClass="" />
    );
    await act(async () => {});
    await act(async () => layout.resize());
    const stack = container.querySelector("[data-figure-stack]")!;
    expect(stack.getAttribute("data-figure-stack")).toBe("pair");
    expect(stack.className).toMatch(/\bgrid-cols-2\b/);
    const boxes = [...container.querySelectorAll("svg[data-figure-view]")].map((svg) =>
      Number(svg.getAttribute("viewBox")!.split(" ")[2])
    );
    // Laid out at its column's width: one unit is one pixel, so the house font is its size on screen.
    expect(boxes).toEqual([292, 292]);
    expect(HOUSE.font).toBeGreaterThanOrEqual(HOUSE.minFontOnScreen);
  });

  it("on an iPad held sideways the two histograms share a row too", async () => {
    // the left pane's figure box at 1180 px wide, less the pane's and the figure's padding
    const layout = observeWidth(460);
    const { container } = render(
      <SpecFigure spec={[SET_A, SET_B]} alt="Two histograms" maxHeightClass="" />
    );
    await act(async () => {});
    await act(async () => layout.resize());
    expect(container.querySelector("[data-figure-stack]")!.getAttribute("data-figure-stack")).toBe(
      "pair"
    );
  });

  it("each half-width histogram keeps every label, apart and inside, down to the least width", () => {
    for (const spec of [SET_A, SET_B])
      for (const width of [292, PAIR_MIN_WIDTH]) {
        const box = pairBox(spec, width);
        expect(box.width).toBe(width);
        expect(checkSpec(spec, [], box).filter((i) => i.code !== "missing_label")).toEqual([]);
        const texts = buildScene(spec, box).items.flatMap((i) => (i.t === "text" ? [i.text] : []));
        // A label on every y tick (0 to 10 by 2) and every bin, the axis names and the title.
        for (const t of ["0", "2", "4", "6", "8", "10", "1", "5", "Number of pets", "Frequency"])
          expect(texts).toContain(t);
        expect(texts).toContain(spec.title);
      }
  });

  it("on a phone the two histograms stack, each the full width", async () => {
    observeWidth(358);
    const { container } = render(
      <SpecFigure spec={[SET_A, SET_B]} alt="Two histograms" maxHeightClass="" />
    );
    await act(async () => {});
    const stack = container.querySelector("[data-figure-stack]")!;
    expect(stack.getAttribute("data-figure-stack")).toBe("");
    expect(stack.className).toMatch(/\bflex-col\b/);
  });
});
