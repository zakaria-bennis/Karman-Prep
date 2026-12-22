import { expect, it } from "vitest";
import { fittedSize } from "./EquationLine";

it("sets a long equation smaller until it fits, and leaves one that fits alone", () => {
  expect(fittedSize(200, 278, 21)).toBe(21);
  expect(fittedSize(390, 312, 20)).toBe(16);
});
it("never goes below a size that can be read, nor reacts to a column not laid out yet", () => {
  expect(fittedSize(2000, 278, 21)).toBe(11);
  expect(fittedSize(390, 0, 21)).toBe(21);
});
