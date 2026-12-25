// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { placeMenu } from "./AnnotationLayer";
import { fit } from "./HighlightMenu";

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

/** Where the pane of a highlight at `at` goes, in a block of text that ends at `end`. */
const where = (pane: HTMLElement, at: ReturnType<typeof words>, end: number, noting = false) =>
  fit(placeMenu(pane, at, end), noting);

describe("where a highlight's pane goes", () => {
  it("goes above the words when there is room on screen, the strip over the first line included", () => {
    const pane = setup(76, 64);
    // the first line sits 91 px into the pane: 167 on screen, 103 under the bar
    expect(where(pane, words(91), 400)).toMatchObject({ below: false, top: 81 });
  });

  it("keeps a note clear of the top bar: two lines, one, or under the text", () => {
    const pane = setup(76, 64);
    const noted = (top: number) => where(pane, words(top), 400, true);
    // two lines are 124 px tall, one is 102; 10 px over the words and 4 px under the bar
    expect(noted(126)).toEqual({ below: false, top: 116, lines: 2 });
    expect(noted(125)).toEqual({ below: false, top: 115, lines: 1 });
    expect(noted(104)).toEqual({ below: false, top: 94, lines: 1 });
    expect(noted(103)).toEqual({ below: true, top: 410, lines: 2 });
  });

  it("goes under the whole block of text, not under the line, when there is no room above", () => {
    const pane = setup(70, 64);
    // the words are 30 px under the bar: no room for a 54 px pane above them
    expect(where(pane, words(24), 400)).toMatchObject({ below: true, top: 410 });
  });

  it("never goes above the top of the screen when the page is scrolled up under the bar", () => {
    const pane = setup(-300, 64);
    // the words are 420 px into the pane: 120 on screen, 56 under the bar
    expect(where(pane, words(420), 600).below).toBe(true);
  });

  it("goes just under the highlight when it is on the block's last line", () => {
    const pane = setup(70, 64);
    expect(where(pane, words(24), 30)).toMatchObject({ below: true, top: 56 });
  });
});
