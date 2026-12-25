// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { moveWord } from "./moved-word";

const page = (fill: string) => {
  document.body.innerHTML = `<div id="pane"><p>Works were lost. Scholars needn\u2019t <span data-blank-fill="good">${fill}</span> they can get a copy.</p><div id="layer"></div></div>`;
  const pane = document.getElementById("pane")!;
  const text = pane.querySelector("p")!.firstChild as Text;
  const to = document.createRange();
  to.setStart(text, text.data.indexOf("Scholars"));
  to.setEnd(text, text.length);
  return { pane, layer: document.getElementById("layer")!, to, words: () => pane.textContent };
};
const quiet = { reduced: true, moved: vi.fn() };

describe("a transition placed by its punctuation", () => {
  beforeEach(() => quiet.moved.mockClear());

  it("goes to the front of its own sentence with the comma before it, and leaves the mark after it", () => {
    const { pane, layer, to, words } = page("despair, though;");
    const [html, before] = [pane.innerHTML, words()];
    const stop = moveWord(pane, layer, { word: "though", to, lower: true }, quiet);
    const front = pane.querySelector<HTMLElement>("[data-front]")!;
    expect(front.dataset.front).toBe("Though, ");
    expect((front.nextSibling as HTMLElement).style.textTransform).toBe("lowercase");
    const gone = pane.querySelector<HTMLElement>("[data-blank-fill] span")!;
    expect([gone.textContent, gone.style.fontSize]).toEqual([", though", "0px"]);
    // no letter of the question is changed, so what a student highlighted stays where it is
    expect(words()).toBe(before);
    stop();
    pane.normalize();
    expect(pane.innerHTML).toBe(html);
  });

  it("leaves the text with both commas when it is an extra", () => {
    const { pane, layer, words } = page("despair, though,");
    moveWord(pane, layer, { word: "though" }, quiet);
    expect(pane.querySelector("[data-blank-fill] span")?.textContent).toBe(", though,");
    expect(pane.querySelector("[data-front]")).toBeNull();
    expect(words()).toContain("despair, though, they");
  });

  it("does not bring old words back over a blank that was filled again meanwhile", () => {
    const { pane, layer, to } = page("despair, though;");
    const blank = pane.querySelector("[data-blank-fill]")!;
    const own = blank.firstChild as Text;
    const stop = moveWord(pane, layer, { word: "though", to }, quiet);
    own.data = "despair\u2014though";
    stop();
    expect(blank.textContent).toBe("despair\u2014though");
  });
});
