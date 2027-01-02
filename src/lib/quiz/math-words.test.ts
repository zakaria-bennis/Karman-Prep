import { expect, it } from "vitest";
import { mathInWords } from "./math-words";

it.each([
  ["$y = 135x + 270$", "y equals 135 x plus 270"],
  ["$\\frac{3}{4}$", "3 over 4"],
  ["$\\dfrac{x+1}{2}$", "the fraction x plus 1, over 2, end fraction"],
  [
    "$g(x) = k(1.84)^{x+4}$",
    "g of x equals k open parenthesis 1.84 close parenthesis to the power x plus 4",
  ],
  ["$x^2 - 3x \\le 0$", "x squared minus 3 x is less than or equal to 0"],
  ["$\\sqrt{2}$ units", "the square root of 2 units"],
  ["$\\sqrt[3]{x + 1}$", "the cube root of x plus 1, end root"],
  ["$a_{1}$ and $a_{2}$", "a sub 1 and a sub 2"],
  ["$\\begin{cases} a = 10b \\\\ a + b = 56 \\end{cases}$", "a equals 10 b and a plus b equals 56"],
  ["$45^\\circ$", "45 degrees"],
  ["$5{,}780$", "5,780"],
  ["$1,200 \\text{ miles}$", "1,200 miles"],
  ["\\(2\\pi r\\)", "2 pi r"],
  ["$\\left(3, -2\\right)$", "open parenthesis 3, minus 2 close parenthesis"],
])("%s", (text, words) => expect(mathInWords(text)).toBe(words));

it("leaves a line with no math as it is", () => {
  expect(mathInWords("The bird migrates in fall.")).toBeNull();
  expect(mathInWords("It costs $5 a day")).toBeNull();
});

it("ends on anything, whole or broken", () => {
  for (const text of ["$\\frac{1$", "$x^$", "$\\$", "$}{$", "$\\sqrt[$"])
    expect(() => mathInWords(text)).not.toThrow();
});
