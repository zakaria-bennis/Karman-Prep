// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { rangesOf, saysValue, viewOf } from "./lit-places";
import { fitOf, headingsSaid, letGo, slideTo } from "./wide-table";

afterEach(() => document.body.replaceChildren());

const pane = (html: string) => {
  const el = document.createElement("div");
  el.innerHTML = `<p data-ink-block="stem">${html}</p>`;
  return document.body.appendChild(el);
};
const lit = (el: HTMLElement, words: string) =>
  rangesOf(el, { in: "text", words }).map((r) => r.cloneContents().textContent);

describe("the words a part lights", () => {
  it("finds math that the calculator's button stands right behind", () => {
    const el = pane(
      `the value of <span>c − b</span><span data-transfer-control><span hidden>Transfer to Calculator</span></span><span> in terms of t</span>`
    );
    expect(lit(el, "c - b")).toEqual(["c − b"]);
  });
  it("finds the last number of an equation on a line of its own", () => {
    const el = pane(`<span style="display: block">x = 169</span><span>Which value</span>`);
    expect(lit(el, "169")).toEqual(["169"]);
  });
  it("does not read a screen reader's note as words of the question", () => {
    const el = pane(`this <u>display</u><span class="sr-only"> End of underlined text.</span> of`);
    expect(lit(el, "underlined text")).toEqual([]);
  });
});

describe("a table too wide for the page", () => {
  /** A frame 300px wide with a pinned column of 100 and three more of 100, 100 and 150. */
  const wide = (swiped = 0, inside = 450) => {
    const el = pane(
      `<div role="region"><table><tbody><tr><th>IBM</th><td>a</td><td>b</td><td>6</td></tr></tbody></table></div>`
    );
    const frame = el.querySelector<HTMLElement>('[role="region"]')!;
    Object.defineProperties(frame, {
      clientWidth: { value: 300 },
      scrollWidth: { value: inside },
    });
    frame.scrollBy = vi.fn();
    const cells = [...el.querySelectorAll("th, td")];
    const put = (e: Element, left: number, right: number) =>
      (e.getBoundingClientRect = () => ({ left, right }) as DOMRect);
    put(frame, 0, 300);
    [0, 100, 200, 300].forEach((at, i) =>
      put(cells[i], i ? at - swiped : 0, i ? [0, 200, 300, 450][i] - swiped : 100)
    );
    return { frame, cells };
  };
  it("shows a cell between the pinned column and the edge", () => {
    const { frame, cells } = wide();
    expect(viewOf(cells[2])).toEqual({ frame, left: 100, right: 300 });
    expect(viewOf(cells[0])).toBeNull();
    expect(viewOf(wide(0, 300).cells[2])).toBeNull();
  });
  it("slides to the first of the cells, and to no other that would push it out", () => {
    const { frame, cells } = wide();
    slideTo([cells[3], cells[1]], false);
    // to the edge of its column, so that no half column stands beside the names (the table's end stops it)
    expect(frame.scrollBy).toHaveBeenCalledWith({ left: 200, behavior: "auto" });
    const back = wide(150);
    slideTo([back.cells[1]], false);
    expect(back.frame.scrollBy).toHaveBeenCalledWith({ left: -150, behavior: "auto" });
  });
  it("holds a column beside the names of the rows where the two that a step compares stand too far apart", () => {
    // names of 80, then columns of 80, 90, 90 and 100
    const el = document.body.appendChild(document.createElement("div"));
    const row = "<th>IBM</th><td>a</td><td>b</td><td>c</td><td>d</td>";
    el.innerHTML = `<div data-ink-figure><div role="region"><table><thead><tr>${row}</tr></thead><tbody><tr>${row}</tr></tbody></table></div></div>`;
    const frame = el.querySelector<HTMLElement>('[role="region"]')!;
    Object.defineProperties(frame, { clientWidth: { value: 300 }, scrollWidth: { value: 440 } });
    frame.scrollBy = vi.fn();
    frame.getBoundingClientRect = () => ({ left: 0, right: 300 }) as DOMRect;
    const edges = [0, 80, 160, 250, 340, 440];
    for (const tr of el.querySelectorAll("tr"))
      [...tr.children].forEach(
        (c, i) =>
          (c.getBoundingClientRect = () =>
            ({ left: edges[i], right: edges[i + 1], width: edges[i + 1] - edges[i] }) as DOMRect)
      );
    const cells = [...el.querySelectorAll<HTMLElement>("tbody th, tbody td")];
    slideTo([cells[4], cells[1]], false);
    const held = [...el.querySelectorAll<HTMLElement>("[data-held]")];
    expect(held.map((c) => [c.textContent, c.style.left])).toEqual([
      ["a", "120px"],
      ["a", "120px"],
    ]);
    // the last column stands right of the held one, whole
    expect(frame.scrollBy).toHaveBeenCalledWith({ left: 180, behavior: "auto" });
    expect(cells[0].style.minWidth).toBe("120px");
    letGo(el);
    expect(el.querySelector("[data-held]")).toBeNull();
    // side by side, neither is held
    slideTo([cells[2], cells[1]], false);
    expect(el.querySelector("[data-held]")).toBeNull();
  });
  it("leaves the table alone when all of them are in sight", () => {
    const { frame, cells } = wide();
    slideTo([cells[1], cells[2]], false);
    expect(frame.scrollBy).not.toHaveBeenCalled();
  });
});

it("finds the columns a step names, but not that of the names of the rows", () => {
  const el = document.createElement("div");
  const head = ["Plant", "Height", "Water source"].map((h) => `<th scope="col">${h}</th>`).join("");
  el.innerHTML = `<div data-ink-figure><table><thead><tr>${head}</tr></thead></table></div>`;
  const said = (say: string) => headingsSaid(el, say).map((th) => th.textContent);
  expect(said("Look at the {1:water source} of each plant.")).toEqual(["Water source"]);
  expect(said("The heights differ.")).toEqual([]);
});

it("knows a table fitted anew from one that was only swiped", () => {
  const el = document.createElement("div");
  el.innerHTML = `<div data-ink-figure><div role="region"><table></table></div></div>`;
  const before = fitOf(el);
  el.querySelector('[role="region"]')!.scrollLeft = 40;
  expect(fitOf(el)).toBe(before);
  el.querySelector("table")!.style.setProperty("--table-pad", "5px");
  expect(fitOf(el)).not.toBe(before);
});

it("knows which numbers of a table a step says", () => {
  expect(saysValue("It fell to {1:1,670} hours.", "1,670")).toBe(true);
  expect(saysValue("It fell to {1:\\(1670\\)} hours.", "1,670")).toBe(true);
  expect(saysValue("It rose by {2:$50} in all.", "$50")).toBe(true);
  expect(saysValue("It changed by {2:\u2212514}.", "-514")).toBe(true);
  expect(saysValue("It was {1:50} and then 3.5.", "5")).toBe(false);
  expect(saysValue("The film was made late.", "Yes")).toBe(false);
});

it("lights the mark a choice ends on where the choices test marks", () => {
  const el = document.createElement("div");
  el.innerHTML = `<div data-ink-choice="D"><span data-choice-words>is it on sale.</span></div>`;
  document.body.append(el);
  const words = (part: string, marks: boolean) =>
    rangesOf(el, { in: "D", words: part }, marks).map((r) => r.cloneContents().textContent);
  expect(words("sale.", true)).toEqual(["sale."]);
  expect(words("sale", true)).toEqual(["sale"]);
  expect(words("sale,", true)).toEqual(["sale"]);
  expect(words("sale.", false)).toEqual(["sale"]);
});
