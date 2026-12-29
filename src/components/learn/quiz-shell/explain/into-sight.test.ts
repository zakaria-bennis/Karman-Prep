import { expect, it } from "vitest";
import { intoSight } from "./into-sight";

const page = { top: 100, bottom: 500 };
const at = (top: number, bottom = top + 20) => ({ top, bottom });

it("stays where it is when all of it is in sight, or there is nothing to see", () => {
  expect(intoSight(page, [at(200), at(400)])).toBe(0);
  expect(intoSight(page, [])).toBe(0);
});

it("brings the first one to the middle", () => {
  expect(intoSight(page, [at(790, 810)])).toBe(500);
  expect(intoSight(page, [at(-210, -190)])).toBe(-500);
});

it("moves no more than it must when the first is in sight already", () => {
  // the second ends at 520, and has to end just over 460
  expect(intoSight(page, [at(300), at(500)])).toBe(61);
});

it("leaves out what does not fit beside the first", () => {
  expect(intoSight(page, [at(300), at(900)])).toBe(0);
  expect(intoSight(page, [at(790, 810), at(1400)])).toBe(500);
});
