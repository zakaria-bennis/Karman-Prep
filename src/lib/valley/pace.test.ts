import { expect, it } from "vitest";
import { inMotion } from "./pace";

it("keeps every pixel on a slow scroll, and less than half on a fast one", () => {
  expect(inMotion(0, 0)).toBe(1);
  /* the slow scroll that is timed: 1.3 screens in 4.5 seconds */
  expect(inMotion(1.3 / 4.5, 0)).toBe(1);
  expect(inMotion(5, 0)).toBe(0.4);
  expect(inMotion(1.5, 0)).toBeCloseTo(0.65);
});

it("has them all back when the first letter comes up", () => {
  expect(inMotion(5, 0.25)).toBe(0.4);
  expect(inMotion(5, 0.6)).toBe(1);
});
