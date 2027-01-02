// @vitest-environment jsdom
// A choice that is stored in pieces of math reads as one, in the question and in the short rows under a step.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { choiceAsPrinted } from "./choice-words";
import { WholeChoice } from "./WholeChoice";

afterEach(cleanup);
const pieces = "\\(x\\) = 60\\(y\\) − 120";
const mathIn = (el: HTMLElement) => el.querySelectorAll(".katex").length;
/** What stands outside the math, in the font of the words. */
const wordsIn = (el: HTMLElement) => {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".katex").forEach((k) => k.remove());
  return copy.textContent!.trim();
};

describe("a whole choice under a step", () => {
  it("joins the pieces of an equation", () => {
    const { container } = render(<WholeChoice text={pieces} math pieces={[]} />);
    expect([mathIn(container), wordsIn(container)]).toEqual([1, ""]);
  });
  it("leaves the words of a reading question alone", () => {
    const { container } = render(<WholeChoice text="2004;" math={false} pieces={[]} />);
    expect([mathIn(container), wordsIn(container)]).toEqual([0, "2004;"]);
    expect(choiceAsPrinted("2004;", false)).toBe("2004;");
  });
  it("its lights stay on their words at a larger text", async () => {
    // jsdom has no layout: two words stand 60 pixels in, on a page whose explanation is drawn twice as large
    const at = (left: number, width: number) => new DOMRect(left, 20, width, 30);
    const rects = vi.fn(() => [at(160, 80)] as unknown as DOMRectList);
    const old = Object.getOwnPropertyDescriptor(Range.prototype, "getClientRects");
    Object.defineProperty(Range.prototype, "getClientRects", { value: rects, configurable: true });
    const box = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(at(100, 200));
    Object.defineProperty(Element.prototype, "currentCSSZoom", { value: 2, configurable: true });
    const { container } = render(
      <WholeChoice
        text="a comet fell"
        math={false}
        pieces={[{ id: "1", words: "comet", tone: "1" as never }]}
      />
    );
    const lit = container.querySelector<HTMLElement>("[data-tint]")!;
    expect([lit.style.left, lit.style.width]).toEqual(["28px", "44px"]);
    box.mockRestore();
    Reflect.deleteProperty(Element.prototype, "currentCSSZoom");
    if (old) Object.defineProperty(Range.prototype, "getClientRects", old);
    else Reflect.deleteProperty(Range.prototype, "getClientRects");
  });
});
