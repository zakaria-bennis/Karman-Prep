import { describe, expect, it } from "vitest";
import { heldEnd } from "./Panel";

describe("the end of a paragraph in an explanation", () => {
  it("holds a last number or letter in math on the line of the word before it", () => {
    expect(heldEnd("The value is \\(-20\\).")).toEqual(["The value ", "is \\(-20\\)."]);
    expect(heldEnd("which is the same as \\(-\\frac{35}{4}\\).")).toEqual([
      "which is the same ",
      "as \\(-\\frac{35}{4}\\).",
    ]);
    expect(heldEnd(" is \\(-\\frac{31}{5}\\), or \\(-6.2\\).")).toEqual([
      " is \\(-\\frac{31}{5}\\), ",
      "or \\(-6.2\\).",
    ]);
    expect(heldEnd("is \\(x\\)?")).toEqual(["", "is \\(x\\)?"]);
    expect(heldEnd(" is the next integer, \\(-15\\).")).toEqual([
      " is the next ",
      "integer, \\(-15\\).",
    ]);
  });

  it("holds a last word on the line of the short piece of math before it", () => {
    expect(heldEnd("a negative \\(a\\) makes \\(-4a\\) positive.")).toEqual([
      "a negative \\(a\\) makes ",
      "\\(-4a\\) positive.",
    ]);
  });

  it("knows a word with a curly apostrophe", () => {
    expect(heldEnd("so the value isn’t \\(-4a\\).")).toEqual(["so the value ", "isn’t \\(-4a\\)."]);
  });

  it("holds a sign that stands alone, but not a comparison", () => {
    expect(heldEnd(" means 2,750 or more, so the sign is \\(\\ge\\).")).toEqual([
      " means 2,750 or more, so the sign ",
      "is \\(\\ge\\).",
    ]);
    expect(heldEnd("the sign is \\(<\\).")).toEqual(["the sign ", "is \\(<\\)."]);
    expect(heldEnd("so \\(x\\ge5\\).")).toEqual(["so \\(x\\ge5\\).", ""]);
  });

  it("leaves an equation, a long expression and the middle of a text alone", () => {
    for (const text of [
      "This gives \\(x=5\\).",
      "Only when \\(p^2<441\\).",
      "Both sides are \\((k-5a)^2(x-k)(x+3k)(y+2)\\).",
      "The value is \\(-20\\) here, and then more words follow",
      "So choice B is correct.",
    ])
      expect(heldEnd(text)).toEqual([text, ""]);
  });
});
