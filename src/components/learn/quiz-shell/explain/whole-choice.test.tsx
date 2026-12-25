// @vitest-environment jsdom
// A choice that is stored in pieces of math reads as one, in the question and in the short rows under a step.
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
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
});
