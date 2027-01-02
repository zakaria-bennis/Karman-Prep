import { expect, it } from "vitest";
import { Calm } from "./calm";

it("slows down and sets off again without a jump, and turns back halfway when asked to", () => {
  const calm = new Calm();
  let was = calm.pace;
  const go = (steps: number, hold: boolean) => {
    for (let i = 0; i < steps; i++) {
      calm.step(1 / 60, hold);
      expect(Math.abs(calm.pace - was)).toBeLessThan(0.02);
      was = calm.pace;
    }
  };
  expect(calm.pace).toBe(1);
  go(40, true);
  expect(calm.pace).toBeGreaterThan(0.1);
  expect(calm.pace).toBeLessThan(0.9);
  go(20, false);
  go(120, true);
  expect(calm.pace).toBe(0);
  go(120, false);
  expect(calm.pace).toBe(1);
});
