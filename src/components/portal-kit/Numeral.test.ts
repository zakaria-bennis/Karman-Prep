import { expect, it } from "vitest";
import { numeralNudge } from "./Numeral";

// measured on the font: the 1 stands to the left in its box, every other figure in the middle
it("moves a number by what its first and last figures need", () => {
  expect(numeralNudge(6)).toBe(0);
  expect(numeralNudge(20)).toBe(0);
  expect(numeralNudge(1)).toBeCloseTo(0.036);
  expect(numeralNudge(10)).toBeCloseTo(-0.03);
  expect(numeralNudge(11)).toBeCloseTo(0.036);
  expect(numeralNudge(21)).toBeCloseTo(0.066);
});
