// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { rangesOf } from "./lit-places";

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
