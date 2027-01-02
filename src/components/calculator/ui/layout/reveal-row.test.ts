// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { revealRow, stopGlide } from "./reveal-row";

// jsdom lays nothing out, so each box gets its place by hand: a list from 0 to `height`, rows of
// 56 px and the empty next row of 54, 8 px apart, moving with the list's scrollTop.
function makeList(rows: number, height: number, rowHeight = 56) {
  const app = document.createElement("section");
  app.innerHTML = `<div class="region"><div class="kc-list-body"><ol></ol><div class="kc-ghost-row" style="margin-top: 8px"></div></div></div>`;
  document.body.append(app);
  const body = app.querySelector<HTMLElement>(".kc-list-body")!;
  const place = (el: Element, top: number, h: number, scrolls = true) => {
    el.getBoundingClientRect = () => new DOMRect(0, top - (scrolls ? body.scrollTop : 0), 300, h);
  };
  place(body, 0, height, false);
  for (let i = 0; i < rows; i++) {
    const li = document.createElement("li");
    li.dataset.rowId = `r${i + 1}`;
    place(li, i * (rowHeight + 8), rowHeight);
    app.querySelector("ol")!.append(li);
  }
  place(app.querySelector(".kc-ghost-row")!, rows * (rowHeight + 8), 54);
  return { app, body, region: app.querySelector<HTMLElement>(".region")! };
}

afterEach(() => document.body.replaceChildren());

it("L-14 brings the empty next row into view under the last row in hand", () => {
  const { region, body } = makeList(3, 218);
  revealRow(region, "r3");
  // The next row ends at 3 * 64 + 54, then the list's own gap and a pixel.
  expect(body.scrollTop).toBe(246 + 8 + 1 - 218);
});

it("L-14 leaves the list alone when the row and the next one already show", () => {
  const { region, body } = makeList(2, 218);
  revealRow(region, "r2");
  expect(body.scrollTop).toBe(0);
});

it("L-14 never pushes the row in hand out at the top to show the next one", () => {
  const { region, body } = makeList(3, 80);
  revealRow(region, "r3");
  expect(body.scrollTop).toBe(128); // the row in hand at the very top, as much of the next as fits
});

it("L-14 scrolls back up to a row above the view", () => {
  const { region, body } = makeList(8, 218);
  body.scrollTop = 300;
  revealRow(region, "r2");
  expect(body.scrollTop).toBe(64);
});

it("L-14 counts what the Show keypad button covers", () => {
  const { app, region, body } = makeList(3, 260);
  revealRow(region, "r3");
  expect(body.scrollTop).toBe(0);
  const button = document.createElement("button");
  button.className = "kc-show-keypad";
  button.getBoundingClientRect = () => new DOMRect(5, 213, 78, 42);
  app.append(button);
  revealRow(region, "r3");
  expect(body.scrollTop).toBe(255 - 213);
});

it("L-14 does nothing without a row, or for a row that is gone", () => {
  const { region, body } = makeList(8, 100);
  revealRow(region, null);
  revealRow(region, "gone");
  expect(body.scrollTop).toBe(0);
});

it("L-14 a gentle move ends with the next row in view, and a finger stops it where it is", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => frames.push(run));
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    if (id) frames[id - 1] = () => {};
  });
  const run = (now: number) => frames[frames.length - 1](now);
  const { region, body } = makeList(3, 218);
  revealRow(region, "r3", true);
  run(0);
  expect(body.scrollTop).toBe(0);
  run(90);
  expect(body.scrollTop).toBeGreaterThan(0);
  expect(body.scrollTop).toBeLessThan(37);
  run(180);
  expect(body.scrollTop).toBe(37);

  body.scrollTop = 0;
  revealRow(region, "r3", true);
  run(0);
  stopGlide(body);
  run(180);
  expect(body.scrollTop).toBe(0);
  vi.unstubAllGlobals();
});
