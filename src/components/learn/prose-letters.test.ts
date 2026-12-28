import { describe, expect, it } from "vitest";
import { mathLetters, proseLetters } from "./prose-letters";

const marked = (text: string, ...math: string[]) =>
  proseLetters(text, mathLetters(math))
    .map((piece, i) => (i % 2 ? `[${piece}]` : piece))
    .join("");

describe("proseLetters", () => {
  it("marks x and y wherever they stand alone", () => {
    expect(marked("What is the value of x + 18?")).toBe("What is the value of [x] + 18?");
    expect(marked("the y-intercept in the xy-plane")).toBe("the [y]-intercept in the [xy]-plane");
    expect(marked("If x + 4y = 31, find (x, y).")).toBe("If [x] + 4[y] = 31, find ([x], [y]).");
  });

  it("marks another letter only when the text's math uses it", () => {
    expect(marked("where k is a constant", "2x + k = 7")).toBe("where [k] is a constant");
    expect(marked("where k is a constant", "2x = 7")).toBe("where k is a constant");
    expect(marked("where t is a time", "\\text{total} = 5")).toBe("where t is a time");
  });

  it("tells the letter a from the article", () => {
    expect(marked("a line with a and b", "a + b")).toBe("a line with [a] and [b]");
    expect(marked("a is a constant", "ax")).toBe("[a] is a constant");
  });

  it("leaves words, units, articles and names alone", () => {
    for (const text of [
      "a cone 5 m tall",
      "4 meters (m)",
      "it's a box",
      "p.m.",
      "circle B",
      "e.g. six",
    ])
      expect(marked(text, "m + s + p + b + e + g + a")).toBe(text);
  });

  it("changes no character of the text", () => {
    const text = "Lines k and m cross the x-axis at (2, 0).";
    expect(proseLetters(text, mathLetters(["k", "m"])).join("")).toBe(text);
  });
});
