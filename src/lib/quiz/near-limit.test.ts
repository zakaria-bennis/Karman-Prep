import { expect, it } from "vitest";
import { hasLimit } from "./near-limit";

it("only a plan with a limit asks, however many the page thinks are left", () => {
  expect(hasLimit(null)).toBe(false); // no limit
  expect(hasLimit(undefined)).toBe(false); // not read
  expect(hasLimit(50)).toBe(true);
  expect(hasLimit(0)).toBe(true);
});
