import { expect, it } from "vitest";
import { sayMath, spoken } from "./say-math";

it.each([
  ["\\frac{3}{4}x^2 \\le 5", "3/4x² ≤ 5"],
  ["\\dfrac{x+1}{2y} = -3", "(x + 1)/2y = -3"],
  ["\\sqrt{x-4}", "√(x - 4)"],
  ["\\sqrt[3]{8}", "∛8"],
  ["V = \\pi r^2 h", "V = π r² h"],
  ["1{,}250", "1,250"],
  ["y = 3^{2x}", "y = 3^2x"],
  ["y = 3^{x+1}", "y = 3^(x + 1)"],
  ["a_1 - b", "a_1 - b"],
  ["\\left( x - 2 \\right)", "( x - 2 )"],
  ["45^\\circ", "45°"],
  ["m\\angle ABC = 90^{\\circ}", "m∠ ABC = 90°"],
  ["\\text{area} = 30\\%", "area = 30%"],
  ["x \\neq 2", "x ≠ 2"],
])("says %s", (latex, words) => expect(sayMath(latex)).toBe(words));

it("says the math in a question's words", () => {
  expect(spoken("Triangle $ABC$ is similar to triangle $DEF$, where $x = 3$.")).toBe(
    "Triangle ABC is similar to triangle DEF, where x = 3."
  );
  expect(spoken("Which choice is best?")).toBe("Which choice is best?");
});
