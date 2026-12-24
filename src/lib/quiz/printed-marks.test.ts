import { describe, expect, it } from "vitest";
import { italicsOf, printedMarks, withItalics } from "./printed-marks";

describe("printedMarks", () => {
  it("prints straight marks curly, one character for one", () => {
    const text = `Hall's painters' "changing minds," she said ("yes").`;
    expect(printedMarks(text)).toBe(`Hall’s painters’ “changing minds,” she said (“yes”).`);
    expect(printedMarks(text)).toHaveLength(text.length);
    expect(printedMarks(`" by John`)).toBe(`" by John`);
  });
  it("leaves feet, inches and a function's prime alone", () => {
    for (const t of [`5'10"`, `12" wide`, "f'(x)", "already “curly” and Poe’s"])
      expect(printedMarks(t)).toBe(t);
  });
  it("keeps a species' name whole, and nothing else", () => {
    expect(printedMarks("the ant P. ohioensis")).toBe("the ant P.\u00a0ohioensis");
    for (const t of ["the U.S. government", "Angel J. Torres", "vitamin D. The"])
      expect(printedMarks(t)).toBe(t);
  });
});

describe("the italics of a question, in its explanation", () => {
  const names = italicsOf(["<i>S. rosetta</i> and <i>Nox</i>, <i>name</i>", null]);
  it("sets titles and species, not a word that was only stressed", () => {
    expect(names).toEqual(["S. rosetta", "Nox"]);
    expect(withItalics("{1:S. rosetta} is in Nox, by name; Noxious \\(Nox\\)", names)).toBe(
      "{1:<i>S. rosetta</i>} is in <i>Nox</i>, by name; Noxious \\(Nox\\)"
    );
  });
  it("keeps short pairs on one line", () => {
    expect(printedMarks("Lee et al. agree, so choice B is out, choices C and D too")).toBe(
      "Lee et\u00a0al. agree, so choice\u00a0B is out, choices C and D too"
    );
  });
});

it("keeps a number and its unit on one line", () => {
  expect(printedMarks("' characters")).toBe("’ characters"); // after a title in italics
  expect(printedMarks("8 cm tall, 5 mice")).toBe("8\u00a0cm tall, 5 mice");
});
