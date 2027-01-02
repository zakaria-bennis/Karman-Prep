// @vitest-environment jsdom
// The gap of a sentence is drawn as an empty box. A listener heard the words on either side run together, with
// nothing between them, and could not know where the answer goes (found 2027-01-01).
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ChooseStep, FillStep } from "@/lib/lessons/steps";
import { Choose } from "./Choose";
import { Fill } from "./Fill";
import { toldApart } from "./kit";

afterEach(cleanup);

const step: FillStep = {
  do: "fill",
  say: "Pick a mark.",
  text: "The lamp has a brass base [] it weighs nine pounds.",
  tiles: ["and", "so", "but"],
  right: 1,
  no: ["No.", null, "No."],
  why: "So.",
};
const heard = (el: Element) => {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden]").forEach((x) => x.remove());
  return copy.textContent?.replace(/\s+/g, " ").trim();
};

it("says blank where the gap is, until it is filled", () => {
  const { container } = render(<Fill step={step} right={vi.fn()} wrong={vi.fn()} say={vi.fn()} />);
  const sentence = container.querySelector("p")!;
  expect(heard(sentence)).toBe("The lamp has a brass base blank it weighs nine pounds.");
  fireEvent.click(screen.getByRole("button", { name: "so" }));
  expect(heard(sentence)).not.toContain("blank");
});

it("says the math of an answer: a button's name leaves it out", () => {
  const choose: ChooseStep = {
    do: "choose",
    say: "Pick.",
    options: ["$\\frac{3}{4}$", "No change", "**$-2x$** feet"],
    right: 0,
    no: [null, "No.", "No."],
    why: "So.",
  };
  render(<Choose step={choose} right={vi.fn()} wrong={vi.fn()} say={vi.fn()} />);
  expect(screen.getByRole("button", { name: "3 over 4" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "No change" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "minus 2 x feet" })).toBeTruthy();
});

it("choices that differ only by a mark say it, and others read as they are", () => {
  const all = ["frost. The", "frost; the", "frost, the", "frost the", "a thaw, then"];
  expect(all.map((_, i) => toldApart(all, i))).toEqual([
    "frost period The",
    "frost semicolon the",
    "frost comma the",
    "frost the",
    "a thaw comma then",
  ]);
  // the names of a tile that is only a mark stay
  expect(toldApart([",", ";", ""], 0)).toBe("Comma");
});

it("a mark inside a short choice is said, a period that only ends one is not", () => {
  const all = [", so", "; so", "noon, then", "It rises.", "$3.5$"];
  expect(all.slice(0, 4).map((_, i) => toldApart(all, i))).toEqual([
    "comma so",
    "semicolon so",
    "noon comma then",
    undefined,
  ]);
});
