// @vitest-environment jsdom
import { expect, it } from "vitest";
import { place, shift } from "./in-sight";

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
it("counts the message that says what is wrong with a field, and not its hint", () => {
  document.body.innerHTML = `<input aria-describedby="hint wrong" /><p id="hint"></p><p id="wrong" role="alert"></p>`;
  const at = (one: string, top: number, bottom: number) => {
    const el = document.querySelector<HTMLElement>(one)!;
    el.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) as DOMRect;
    return el;
  };
  at("#hint", 500, 520);
  at("#wrong", 150, 170);
  expect(place(at("input", 100, 140))).toEqual({ top: 100, bottom: 170 });
});
