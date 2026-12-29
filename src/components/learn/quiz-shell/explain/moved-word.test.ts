// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { moveWord } from "./moved-word";

const page = (fill: string, said = "Scholars needn\u2019t ") => {
  document.body.innerHTML = `<div id="pane"><p>Works were lost. ${said}<span data-blank-fill="good">${fill}</span> they can get a copy.</p><div id="layer"></div></div>`;
  const pane = document.getElementById("pane")!;
  const text = pane.querySelector("p")!.firstChild as Text;
  const to = document.createRange();
  to.setStart(text, text.data.indexOf("Scholars"));
  to.setEnd(text, text.length);
  return {
    pane,
    layer: document.getElementById("layer")!,
    to,
    words: () => pane.textContent,
  };
};
const quiet = { reduced: true, moved: vi.fn() };

describe("a transition placed by its punctuation", () => {
  beforeEach(() => quiet.moved.mockClear());

  it("goes to the front of its own sentence with the comma before it, and leaves the mark after it", () => {
    const { pane, layer, to, words } = page("despair, though;");
    const [html, before] = [pane.innerHTML, words()];
    const stop = moveWord(pane, layer, { word: "though", to, lower: true }, quiet);
    const front = pane.querySelector<HTMLElement>("[data-front]")!;
    expect(front.dataset.front).toBe("Though,");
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

  it("leaves one comma where the text needs a comma without the word, too", () => {
    const { pane, layer } = page("electricity, though,");
    moveWord(pane, layer, { word: "though", comma: true }, quiet);
    const gone = pane.querySelector<HTMLElement>("[data-blank-fill] span")!;
    expect([gone.textContent, gone.style.fontSize]).toEqual([", though", "0px"]);
    expect(gone.nextSibling?.textContent).toBe(",");
  });

  it("takes the comma inside a closing quotation mark along", () => {
    const { pane, layer, to } = page("\u201cDelight,\u201d however;");
    const before = pane.innerHTML;
    const stop = moveWord(pane, layer, { word: "however", to }, quiet);
    const away = [...pane.querySelectorAll<HTMLElement>("[data-blank-fill] span")];
    expect(away.filter((s) => s.style.fontSize === "0px").map((s) => s.textContent)).toEqual([
      ",",
      " however",
    ]);
    stop();
    pane.normalize();
    expect(pane.innerHTML).toBe(before);
  });

  it("takes the comma along that the passage prints before the blank", () => {
    const seen = (pane: HTMLElement) => {
      const copy = pane.cloneNode(true) as HTMLElement;
      copy.querySelectorAll<HTMLElement>("span").forEach((s) => {
        if (s.style.fontSize === "0px") s.remove();
      });
      return copy.textContent;
    };
    for (const [said, fill, front, left] of [
      ["Scholars agree, ", "however. All", true, "Scholars agree. All they"],
      [
        "Scholars sang \u201cDelight,\u201d ",
        "however. He",
        true,
        "sang \u201cDelight\u201d. He they",
      ],
      ["Scholars agree, ", "however, all", false, "Scholars agree all they"],
    ] as const) {
      const { pane, layer, to } = page(fill, said);
      const before = pane.innerHTML;
      const stop = moveWord(pane, layer, { word: "however", to: front ? to : undefined }, quiet);
      expect(seen(pane)).toContain(left);
      const hidden = [...pane.querySelectorAll<HTMLElement>("span")].filter(
        (s) => s.style.fontSize === "0px"
      );
      expect(hidden.every((s) => s.style.whiteSpace === "nowrap" && "nowrap" in s.dataset)).toBe(
        true
      );
      // without the word, the blank's own line starts at the next word, not at a space
      const rest = pane.querySelector("[data-blank-fill]")!.lastChild!.textContent;
      if (!front) expect(rest).toBe("all");
      stop();
      pane.normalize();
      expect(pane.innerHTML).toBe(before);
    }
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
