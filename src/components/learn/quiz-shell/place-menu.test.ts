// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { placeMenu } from "./AnnotationLayer";

/** A pane whose top is `paneTop` on screen, under a top bar whose foot is at `barBottom`. */
function setup(paneTop: number, barBottom: number) {
  const shell = document.createElement("div");
  shell.setAttribute("data-quiz-shell", "");
  const bar = document.createElement("header");
  bar.setAttribute("data-quiz-bar", "top");
  const pane = document.createElement("div");
  shell.append(bar, pane);
  document.body.replaceChildren(shell);
  const rect = (top: number, bottom: number) => () => ({ top, bottom }) as DOMRect;
  bar.getBoundingClientRect = rect(0, barBottom);
  pane.getBoundingClientRect = rect(paneTop, paneTop + 800);
  return pane;
}

const words = (top: number) => ({ left: 20, top, width: 120, height: 22 });

describe("where a highlight's pane goes", () => {
  it("goes above the words when there is room on screen, the strip over the first line included", () => {
    const pane = setup(76, 64);
    // the first line sits 111 px into the pane: 187 on screen, 123 under the bar
    expect(placeMenu(pane, words(111), 400)).toEqual({ below: false, top: 101 });
  });

  it("goes under the whole block of text, not under the line, when there is no room above", () => {
    const pane = setup(70, 64);
    // the words are 30 px under the bar: no room for a 54 px pane above them
    const at = words(24);
    expect(placeMenu(pane, at, 400)).toEqual({ below: true, top: 410 });
  });

  it("never goes above the top of the screen when the page is scrolled up under the bar", () => {
    const pane = setup(-300, 64);
    // the words are 420 px into the pane: 120 on screen, 56 under the bar
    expect(placeMenu(pane, words(420), 600).below).toBe(true);
  });

  it("goes just under the highlight when it is on the block's last line", () => {
    const pane = setup(70, 64);
    expect(placeMenu(pane, words(24), 30)).toEqual({ below: true, top: 56 });
  });
});
