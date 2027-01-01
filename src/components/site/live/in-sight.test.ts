import { expect, it } from "vitest";
import { shift } from "./in-sight";

const room = { top: 90, bottom: 340 };
it("leaves what is clear where it is", () => {
  expect(shift({ top: 90, bottom: 140 }, room)).toBe(0);
});
it("brings what is behind the top bar or the cookie card into the clear", () => {
  expect(shift({ top: 20, bottom: 60 }, room)).toBe(-70);
  expect(shift({ top: 320, bottom: 360 }, room)).toBe(20);
});
it("shows the top of something taller than the room", () => {
  expect(shift({ top: 200, bottom: 900 }, room)).toBe(110);
});
