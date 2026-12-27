import { describe, expect, it } from "vitest";
import { coloredBits, uncolored } from "./guide";
import { holdsWords } from "./guide-text";

it("tells words with math inside from TeX whose new row opens on a bracket", () => {
  expect(holdsWords("\\(5\\) for each token")).toBe(true);
  expect(holdsWords("cost: \\(3x\\)")).toBe(true);
  expect(holdsWords("\\begin{aligned}(0,1)&:2<3\\\\(1,0)&:4<5\\end{aligned}")).toBe(false);
});

describe("coloredBits", () => {
  it("ends a colored piece at its own brace, whatever the math inside holds", () => {
    expect(coloredBits("Add {3:\\(2{,}661\\)} to {1:the total}.")).toEqual([
      { words: "Add " },
      { tint: "3", words: "\\(2{,}661\\)" },
      { words: " to " },
      { tint: "1", words: "the total" },
      { words: "." },
    ]);
    expect(uncolored("{2:\\(\\frac{1}{2}\\)} of \\(\\{1, 2\\}\\)")).toBe(
      "\\(\\frac{1}{2}\\) of \\(\\{1, 2\\}\\)"
    );
  });
});
