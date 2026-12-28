// @vitest-environment jsdom
// The copy of the quiz that the ending breaks: what a student sees is on it, once, and nothing they do not see.
import { afterEach, expect, it, vi } from "vitest";
import { drawCard } from "./drawCard";

type Drawn = { words: string; clips: number };
/** What is written on the copy of `html`. jsdom lays nothing out: every box stands at the same place. */
function wordsOn(html: string): Drawn[] {
  const out: Drawn[] = [];
  let clips = 0;
  const kept: number[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (own, key: string) =>
      key in own
        ? own[key]
        : key === "measureText"
          ? () => ({ width: 10, fontBoundingBoxAscent: 8, fontBoundingBoxDescent: 2 })
          : key === "fillText"
            ? (words: string) => out.push({ words, clips })
            : key === "clip"
              ? () => clips++
              : key === "save"
                ? () => kept.push(clips)
                : key === "restore"
                  ? () => (clips = kept.pop() ?? 0)
                  : () => undefined,
    set: (own, key: string, v) => ((own[key] = v), true),
    has: () => false,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  const box = { left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 } as DOMRect;
  const pixel = { left: 0, top: 0, right: 1, bottom: 1, width: 1, height: 1 } as DOMRect;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return this.hasAttribute("data-pixel") ? pixel : box;
  });
  Range.prototype.getBoundingClientRect = () => box;
  Range.prototype.getClientRects = () => [box] as unknown as DOMRectList;
  document.body.innerHTML = `<div id="card">${html}</div>`;
  drawCard(document.getElementById("card")!, 1);
  return out;
}
const said = (html: string) => wordsOn(html).map((d) => d.words);
afterEach(() => vi.restoreAllMocks());

it("writes typeset math once, not its hidden copy too", () => {
  expect(
    said(
      '<span class="katex"><span class="katex-mathml"><math><mi>x</mi></math></span><span class="katex-html">x</span></span>'
    )
  ).toEqual(["x"]);
});

it("writes the words beside an icon or a lit word", () => {
  expect(said("<button>Finish <svg></svg></button>")).toEqual(["Finish"]);
  expect(said("<p>rose <i>from</i> 77</p>")).toEqual(["rose", "from", "77"]);
});

it("leaves out what only a screen reader says, and what is hidden", () => {
  expect(
    said(
      `Yes <span class="sr-only">correct answer</span>
       <span data-pixel style="position:absolute;overflow:hidden">Not quite.</span>
       <span style="display:none">gone</span><span style="opacity:0">clear</span>
       <span style="visibility:hidden">under <b style="visibility:visible">over</b></span>`
    )
  ).toEqual(["Yes", "over"]);
});

it("cuts off what a pane cuts off, so a wide table never runs over the choices", () => {
  const [table, choice] = wordsOn('<div style="overflow-x:auto"><b>2005</b></div><p>Choice</p>');
  expect(table).toMatchObject({ words: "2005", clips: 1 });
  expect(choice).toMatchObject({ words: "Choice", clips: 0 });
});

it("leaves the landscape to the page, with all it stands in", () => {
  expect(said('<div>floor <i class="kp-backdrop">sky</i></div><p>Words</p>')).toEqual(["Words"]);
});
