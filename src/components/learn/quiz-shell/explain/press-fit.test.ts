// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fitRow, keepRow, pressFit, pressPoint, sizeToFit } from "./press-fit";

describe("a typed line too long for its row", () => {
  it("is written smaller by as much as it is too wide, and never tiny", () => {
    expect(sizeToFit(20, 300, 280)).toBeNull();
    expect(sizeToFit(20, 270, 300)).toBe(18);
    expect(sizeToFit(20, 100, 400)).toBe(12);
    expect(sizeToFit(20, 0, 400)).toBeNull();
  });

  it("changes only its own row", () => {
    const frame = document.createElement("div");
    frame.innerHTML = ["a", "b"]
      .map(
        (id) =>
          `<div data-row-id="${id}"><i class="mq-root-block" style="font-size:20px"></i></div>`
      )
      .join("");
    for (const el of frame.querySelectorAll(".mq-root-block")) {
      Object.defineProperty(el, "clientWidth", { value: 270 });
      Object.defineProperty(el, "scrollWidth", { value: 300 });
    }
    document.body.append(frame);
    fitRow(frame, "a");
    const size = (id: string) =>
      frame
        .querySelector<HTMLElement>(`[data-row-id="${id}"]`)
        ?.style.getPropertyValue("--kc-size-math");
    expect([size("a"), size("b")]).toEqual(["18px", ""]);
  });
});

describe("the line in use stays in sight", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const listWith = (start: number) => {
    const frame = document.createElement("div");
    frame.innerHTML = '<div style="overflow-y:auto"><div data-row-id="a"></div></div>';
    document.body.append(frame);
    const list = frame.firstElementChild as HTMLElement;
    const row = list.firstElementChild as HTMLElement;
    const at = { height: 50, up: 0, glides: true };
    const box = (top: number, h: number) => ({ top, bottom: top + h, height: h }) as DOMRect;
    list.getBoundingClientRect = () => box(0, 80);
    row.getBoundingClientRect = () => box(start - at.up, at.height);
    Object.defineProperty(row, "offsetHeight", { get: () => at.height });
    Object.defineProperty(list, "clientHeight", { value: 80 });
    Object.defineProperty(list, "scrollHeight", { value: 400 });
    Object.defineProperty(list, "scrollTop", { get: () => at.up });
    const moves: number[] = [];
    list.scrollBy = ((o: ScrollToOptions) => {
      moves.push(o.top ?? 0);
      if (at.glides) at.up += o.top ?? 0;
    }) as typeof list.scrollBy;
    return { frame, list, at, moves };
  };

  it("is shown again when it has grown, and a list the student scrolls is left alone", () => {
    const { frame, list, at, moves } = listWith(20);
    const stop = keepRow(frame, "a", true);
    expect(moves).toEqual([]); // whole already
    at.height = 75; // its answer has come
    vi.advanceTimersByTime(600);
    expect(moves).toEqual([18]);
    list.dispatchEvent(new Event("wheel", { bubbles: true }));
    at.up = 0; // the student scrolls back up
    vi.advanceTimersByTime(600);
    expect(moves).toEqual([18]);
    stop();
    at.height = 90;
    vi.advanceTimersByTime(2000);
    expect(moves).toEqual([18]);
  });

  it("is brought into sight again when the calculator's own jump has ended the glide", () => {
    const { frame, at, moves } = listWith(150);
    at.glides = false; // cancelled before it has moved
    const stop = keepRow(frame, "a", false);
    expect(moves).toEqual([124]);
    at.glides = true;
    vi.advanceTimersByTime(300);
    expect(moves).toEqual([124, 124]);
    vi.advanceTimersByTime(6000);
    expect(moves).toEqual([124, 124]); // in sight: left there
    stop();
  });

  it("waits while a glide is still under way", () => {
    const { frame, at, moves } = listWith(150);
    at.glides = false;
    const stop = keepRow(frame, "a", false);
    at.up = 40; // on its way
    vi.advanceTimersByTime(260);
    expect(moves).toEqual([124]);
    at.up = 124;
    vi.advanceTimersByTime(1000);
    expect(moves).toEqual([124]);
    stop();
  });
});

describe("the result of a line stays in sight", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  /** A list 100 high with one row, whose parts stand at these heights in it. */
  const listOf = (high: number, parts: Record<string, [number, number]>) => {
    const frame = document.createElement("div");
    frame.innerHTML = `<div style="overflow-y:auto"><div data-row-id="a"></div></div>`;
    document.body.append(frame);
    const list = frame.firstElementChild as HTMLElement;
    const row = list.firstElementChild as HTMLElement;
    let up = 0;
    const place = (el: Element, top: number, bottom: number) => {
      el.getBoundingClientRect = () => ({ top: top - up, bottom: bottom - up }) as DOMRect;
    };
    const add = () => {
      for (const [name, [top, bottom]] of Object.entries(parts)) {
        const el = document.createElement("i");
        el.className = name;
        row.append(el);
        place(el, top, bottom);
      }
    };
    list.getBoundingClientRect = () => ({ top: 0, bottom: 100 }) as DOMRect;
    place(row, 0, high);
    Object.defineProperty(list, "scrollTop", { get: () => up });
    list.scrollBy = ((o: ScrollToOptions) => void (up += o.top ?? 0)) as typeof list.scrollBy;
    return { frame, row, add, up: () => up };
  };

  it("shows the value of a line that is taller than the list", () => {
    const { frame, add, up } = listOf(150, { "kc-row-value": [120, 150] });
    add();
    keepRow(frame, "a", true)();
    expect(up()).toBe(54);
  });

  it("shows the numbers of a typed regression before its statistics", () => {
    const { frame, add, up } = listOf(180, { "kc-regression-params": [70, 110] });
    add();
    keepRow(frame, "a", true)();
    expect(up()).toBe(14);
  });

  it("shows the equation of a table's curve, also when it comes late", () => {
    const { frame, row, add, up } = listOf(430, {
      "kc-tr-equation": [250, 280],
      "kc-regression-params": [285, 340],
    });
    row.insertAdjacentHTML(
      "beforeend",
      `<b aria-label="Add Regression"></b><span class="kc-tr-model"><button></button></span>
       <b role="option" aria-label="Linear Regression"></b>`
    );
    const stop = pressFit(frame, "Linear Regression", { reduced: true, ring: "r" });
    vi.advanceTimersByTime(900);
    expect(up()).toBe(0);
    add();
    vi.advanceTimersByTime(600);
    expect(up()).toBe(244);
    stop();
  });
});

describe("a point that is pressed to read it", () => {
  /** A graph whose first press chooses the line and whose next ones open and close the label. */
  function graph(chosen = false) {
    const frame = document.createElement("div");
    frame.innerHTML = `<div class="kc-graph-surface"></div>`;
    document.body.append(frame);
    const surface = frame.firstElementChild as HTMLElement;
    const presses: number[] = [];
    const label = () => frame.querySelector("[data-poi-label]");
    const redraw = () => label()?.remove();
    surface.addEventListener("pointerdown", (e) => {
      presses.push(e.clientX);
      if (!chosen) chosen = true;
      else if (label()) redraw();
      else frame.insertAdjacentHTML("beforeend", "<b data-poi-label></b>");
    });
    return { frame, surface, presses, label, redraw };
  }
  const at = { x: 30, y: 10 };

  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("is pressed twice when its line has to be chosen, and then left alone", () => {
    const { frame, presses, label } = graph();
    pressPoint(frame, () => at, { reduced: false, ring: "r", presses: 2 });
    vi.advanceTimersByTime(20_000);
    expect(presses).toEqual([30, 30]);
    expect(label()).not.toBeNull();
    expect(document.querySelector(".r")).toBeNull();
  });

  it("is pressed again when a graph drawn anew has closed its label", () => {
    const { frame, presses, label, redraw } = graph();
    pressPoint(frame, () => at, { reduced: false, ring: "r", presses: 2 });
    vi.advanceTimersByTime(3300);
    redraw();
    vi.advanceTimersByTime(20_000);
    expect(presses).toHaveLength(3);
    expect(label()).not.toBeNull();
  });

  it("is pressed where it is by then, not where it was when the ring was drawn", () => {
    const { frame, presses } = graph(true);
    let x = 30;
    pressPoint(frame, () => ({ x, y: 10 }), { reduced: false, ring: "r" });
    vi.advanceTimersByTime(1000);
    x = 50;
    vi.advanceTimersByTime(20_000);
    expect(presses).toEqual([50]);
  });

  it("stays open under a line of words, and is not pressed while it is open", () => {
    const { frame, presses, label, redraw } = graph(true);
    frame.insertAdjacentHTML("beforeend", "<b data-poi-label></b>");
    pressPoint(frame, () => at, { reduced: true, ring: "r", presses: 0 });
    vi.advanceTimersByTime(1000);
    expect(presses).toEqual([]);
    redraw();
    vi.advanceTimersByTime(1000);
    expect(presses).toHaveLength(1);
    expect(label()).not.toBeNull();
  });

  it("is given up after three more presses, and at once when the student takes the graph", () => {
    const dead = graph(true);
    dead.surface.addEventListener("pointerdown", () => dead.redraw());
    pressPoint(dead.frame, () => at, { reduced: true, ring: "r" });
    vi.advanceTimersByTime(20_000);
    expect(dead.presses).toHaveLength(4);

    const theirs = graph(true);
    pressPoint(theirs.frame, () => at, { reduced: false, ring: "r" });
    vi.advanceTimersByTime(800);
    theirs.frame.dispatchEvent(new Event("wheel"));
    vi.advanceTimersByTime(20_000);
    expect(theirs.presses).toEqual([]);
    expect(document.querySelector(".r")).toBeNull();
  });
});
