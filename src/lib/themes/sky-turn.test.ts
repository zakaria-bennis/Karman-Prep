// The scene behind a page follows the light and dark switch as quickly as a button (founder, 2026-12-28).
import { expect, it, vi } from "vitest";
import { settleColors, SKY_TURN, skyTurn } from "./sky-turn";

it("shows a change in its first picture and is most of the way there within 100 ms", () => {
  expect(skyTurn(0)).toBeGreaterThan(0.1);
  expect(skyTurn(100)).toBeGreaterThan(0.75);
});

it("ends the color fades of links and buttons, and leaves the knob moving", () => {
  const fade = (transitionProperty?: string) => ({ transitionProperty, finish: vi.fn() });
  const [link, card, knob, drawing] = ["color", "box-shadow", "--switch-sky", undefined].map(fade);
  vi.stubGlobal("document", { getAnimations: () => [link, card, knob, drawing] });
  vi.stubGlobal("requestAnimationFrame", (next: () => void) => next());
  settleColors();
  vi.unstubAllGlobals();
  expect(link.finish).toHaveBeenCalledOnce();
  expect(card.finish).toHaveBeenCalledOnce();
  expect(knob.finish).not.toHaveBeenCalled();
  expect(drawing.finish).not.toHaveBeenCalled();
});

it("ends within a third of a second and stays there", () => {
  expect(SKY_TURN).toBeLessThanOrEqual(350);
  expect(skyTurn(SKY_TURN)).toBe(1);
  expect(skyTurn(5000)).toBe(1);
});
