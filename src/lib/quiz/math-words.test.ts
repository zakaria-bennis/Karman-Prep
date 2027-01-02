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
  // heard by a blind tester as "open bracket 4 p t close bracket", "bar x bar" and "phantom x" (2027-01-01)
  [
    "\\(70 \\ge 40 \\\\[4pt] 70 \\ge 65\\)",
    "70 is greater than or equal to 40 and 70 is greater than or equal to 65",
  ],
  ["$-2|5x + 8|$", "minus 2 the absolute value of 5 x plus 8, end absolute value"],
  [
    "$\\left|x\\right| = \\lvert 3 \\rvert$",
    "the absolute value of x, end absolute value equals the absolute value of 3, end absolute value",
  ],
  ["$\\sqrt{\\phantom{x}}$", "the square root sign"],
  ["$y = 2$\n$x = 7$", "y equals 2, x equals 7"],
  ["$\\$240 + 5$", "240 dollars plus 5"],
])("%s", (text, words) => expect(mathInWords(text)).toBe(words));

it("leaves a line with no math as it is", () => {
  expect(mathInWords("The bird migrates in fall.")).toBeNull();
  expect(mathInWords("It costs $5 a day")).toBeNull();
  // two prices are no formula between them: it was spelled out letter by letter
  expect(mathInWords("She paid $145 for it. Each package cost $3, and each bar $2.")).toBeNull();
});

it("ends on anything, whole or broken", () => {
  for (const text of ["$\\frac{1$", "$x^$", "$\\$", "$}{$", "$\\sqrt[$"])
    expect(() => mathInWords(text)).not.toThrow();
});
