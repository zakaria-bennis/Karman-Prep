// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { charOffsetIn, createDomLayout, hitTest } from "./dom-anchors";

function pane(html: string) {
  const el = document.createElement("div");
  el.dataset.quizPane = "question";
  el.innerHTML = html;
  document.body.append(el);
  return el;
}

describe("dom anchors", () => {
  it("counts character offsets across nested text", () => {
    const el = pane('<p data-ink-block="stem">Hello <b>big</b> world</p>');
    const block = el.querySelector("[data-ink-block]")!;
    const world = block.lastChild as Text;
    expect(charOffsetIn(block, world, 1)).toBe("Hello big".length + 1);
  });
  it("a hit inside KaTeX anchors to its block", () => {
    const el = pane(
      '<p data-ink-block="stem">x <span class="katex"><span id="m">y</span></span></p>'
    );
    const target = el.querySelector("#m")!;
    expect(hitTest(el, target, 0, 0)).toEqual({ kind: "block", blockId: "stem" });
  });
  it("a hit on a choice anchors to the choice", () => {
    const el = pane('<div data-ink-choice="C"><span id="t">text</span></div>');
    expect(hitTest(el, el.querySelector("#t")!, 0, 0)).toEqual({ kind: "choice", letter: "C" });
  });
  it("blank space anchors to the pane", () => {
    const el = pane("<div id='gap'></div>");
    expect(hitTest(el, el.querySelector("#gap")!, 0, 0)).toEqual({
      kind: "block",
      blockId: "__pane:question",
    });
  });
  it("an anchor missing from this pane resolves to null", () => {
    const el = pane("<p data-ink-block='stem'>a</p>");
    const layout = createDomLayout(el);
    expect(layout.choice("D")).toBeNull();
    expect(layout.block("passage")).toBeNull();
    expect(layout.block("__pane:question")).not.toBeNull();
    expect(layout.block("__pane:passage")).toBeNull();
  });
  it("a mark stays on the drawing when the figure's box changes shape", () => {
    const el = pane('<div data-ink-figure="figure"><svg viewBox="0 0 400 300"></svg></div>');
    const svg = el.querySelector("svg")!;
    Object.defineProperty(svg, "viewBox", {
      value: { baseVal: { x: 0, y: 0, width: 400, height: 300 } },
    });
    const box = (width: number, height: number) => {
      svg.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
      return createDomLayout(el).figure("figure");
    };
    // the box has the drawing's own shape
    expect(box(400, 300)).toEqual({ left: 0, top: 0, scaleX: 1, scaleY: 1 });
    // half as wide but nearly as tall, beside the calculator: drawn at half size, in the middle
    expect(box(200, 250)).toEqual({ left: 0, top: 50, scaleX: 0.5, scaleY: 0.5 });
    // wider than the drawing
    expect(box(600, 300)).toEqual({ left: 100, top: 0, scaleX: 1, scaleY: 1 });
  });
  it("a mark stays on an engine figure that is laid out again for a narrow pane", () => {
    const el = pane(
      '<div data-ink-figure="figure"><svg data-figure-view=""><path data-part="big"/><text>A</text></svg></div>'
    );
    const svg = el.querySelector("svg")!;
    const path = el.querySelector("path") as unknown as SVGGraphicsElement;
    const at = (view: [number, number], drawn: [number, number, number, number]) => {
      const [x, y, width, height] = drawn;
      path.getBBox = () => ({ x, y, width, height }) as DOMRect;
      Object.defineProperty(svg, "viewBox", {
        configurable: true,
        value: { baseVal: { x: 0, y: 0, width: view[0], height: view[1] } },
      });
      svg.getBoundingClientRect = () => new DOMRect(0, 0, view[0], view[1]);
      return createDomLayout(el).figure("figure");
    };
    expect(at([400, 300], [50, 40, 300, 200])).toEqual({ left: 50, top: 40, scaleX: 3, scaleY: 2 });
    // the same triangle, drawn smaller and lower in a tall, narrow box
    expect(at([270, 300], [35, 90, 150, 100])).toEqual({
      left: 35,
      top: 90,
      scaleX: 1.5,
      scaleY: 1,
    });
  });
});
