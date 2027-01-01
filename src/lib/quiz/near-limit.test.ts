import { expect, it } from "vitest";
import { nearLimit } from "./near-limit";

it("asks only on a limited plan, and only close to its last question", () => {
  expect(nearLimit(null, 400)).toBe(false); // no limit
  expect(nearLimit(undefined, 400)).toBe(false); // not read
  expect(nearLimit(50, 3)).toBe(false);
  expect(nearLimit(21, 1)).toBe(true);
  expect(nearLimit(1, 0)).toBe(true);
  // read before other answers were given: still asks
  expect(nearLimit(5, 9)).toBe(true);
});
