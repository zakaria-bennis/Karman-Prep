import { describe, expect, it } from "vitest";
import { stretchParens } from "./stretch-parens";

describe("stretchParens", () => {
  it("grows a pair around a fraction", () => {
    expect(stretchParens("3\\left(x\\right) + (\\frac{1}{2})^{t}")).toBe(
      "3\\left(x\\right) + \\left(\\frac{1}{2}\\right)^{t}"
    );
  });
  it("grows only the pair that holds the fraction", () => {
    expect(stretchParens("f(x) = 5(\\dfrac{x}{3} - 1)")).toBe(
      "f(x) = 5\\left(\\dfrac{x}{3} - 1\\right)"
    );
  });
  it("leaves sized, unpaired and fraction-free brackets alone", () => {
    expect(stretchParens("\\big(\\frac{1}{2}\\big)")).toBe("\\big(\\frac{1}{2}\\big)");
    expect(stretchParens("(x+1)(x-2)")).toBe("(x+1)(x-2)");
    expect(stretchParens("\\frac{1}{2}(x")).toBe("\\frac{1}{2}(x");
  });
});
