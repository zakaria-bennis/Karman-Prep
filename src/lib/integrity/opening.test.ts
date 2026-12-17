import { describe, expect, it } from "vitest";
import { opening } from "./opening";

// invented question text only: the repository is public
describe("a question's opening words", () => {
  it("keeps money as a dollar sign, never a backslash", () => {
    expect(opening("A shop rents a ladder for \\$245 a month.")).toBe(
      "A shop rents a ladder for $245 a month."
    );
    expect(opening("It costs $\\$12.50$ per hour.")).toBe("It costs $12.50 per hour.");
  });

  it("reads percents, fractions, exponents and roots as on paper", () => {
    expect(opening("About 40\\% of the $30$ jars are full.")).toBe(
      "About 40% of the 30 jars are full."
    );
    expect(opening("If $\\frac{3}{4}x = 9$, what is $x$?")).toBe("If 3/4x = 9, what is x?");
    expect(opening("$\\dfrac{x+1}{2}$ equals 5")).toBe("(x+1)/2 equals 5");
    expect(opening("The area is $x^{2} + 3x^2 - y_{1}$")).toBe("The area is x² + 3x² - y₁");
    expect(opening("Let $f(x) = 2^{x-1}$")).toBe("Let f(x) = 2^(x-1)");
    expect(opening("Angle $A$ is $40^{\\circ}$ and $\\sqrt{16} \\times 2 \\le 9$")).toBe(
      "Angle A is 40° and √16 × 2 ≤ 9"
    );
    expect(opening("Point $\\left(2, 3\\right)$ on $\\overline{AB}$")).toBe("Point (2, 3) on AB");
  });

  it("joins math to the word beside it, as on paper", () => {
    expect(opening("A line in the $xy$-plane has slope $m$.")).toBe(
      "A line in the xy-plane has slope m."
    );
  });

  it("leaves no backslash, brace or math delimiter behind", () => {
    const out = opening("$\\mathrm{km}$ and $\\text{cost}$ with \\unknown{z} {braces} $$y$$");
    expect(out).not.toMatch(/[\\{}$]/);
  });

  it("stops at twelve words", () => {
    expect(opening("one two three four five six seven eight nine ten eleven twelve thirteen")).toBe(
      "one two three four five six seven eight nine ten eleven twelve..."
    );
  });
});
