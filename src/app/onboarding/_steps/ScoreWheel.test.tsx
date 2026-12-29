// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScoreWheel } from "./ScoreWheel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let wheel: HTMLElement;

beforeEach(() => {
  window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia;
  const box = document.createElement("div");
  document.body.append(box);
  root = createRoot(box);
  act(() => root.render(<ScoreWheel label="Your goal" value="1200" onChange={() => {}} />));
  wheel = box.querySelector<HTMLElement>('[role="spinbutton"]')!;
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

it("scrolls by itself: the mouse wheel is left to the browser, and never moves the page", () => {
  const by = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  const turn = new WheelEvent("wheel", { deltaY: 120, bubbles: true, cancelable: true });
  wheel.dispatchEvent(turn);
  expect(turn.defaultPrevented).toBe(false);
  expect(by).not.toHaveBeenCalled();
});

it("is not dragged by a mouse, and has no arrows to press", () => {
  const from = wheel.scrollTop;
  for (const [type, clientY] of [
    ["pointerdown", 100],
    ["pointermove", 180],
    ["pointerup", 180],
  ] as const)
    act(
      () => void wheel.dispatchEvent(new MouseEvent(type, { bubbles: true, clientY, buttons: 1 }))
    );
  expect(wheel.scrollTop).toBe(from);
  // every button is a score
  const buttons = [...document.querySelectorAll("button")].map((b) => b.textContent);
  expect(buttons).toHaveLength(121);
  expect(buttons.every((b) => /^\d{3,4}$/.test(b ?? ""))).toBe(true);
});

it("turns to a score that is pressed, typed, or reached with the arrow keys", () => {
  const to = vi.fn();
  wheel.scrollTo = to as unknown as typeof wheel.scrollTo;
  Object.defineProperty(wheel.firstElementChild, "offsetHeight", { value: 50 });
  const row = (score: number) => ((1600 - score) / 10) * 50;
  const last = () => to.mock.lastCall?.[0].top;
  act(() => [...wheel.querySelectorAll("button")].find((b) => b.textContent === "1220")!.click());
  expect(last()).toBe(row(1220));
  const key = (k: string) =>
    act(() => void wheel.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })));
  key("ArrowUp");
  expect(last()).toBe(row(1210));
  for (const k of "1350") key(k);
  expect(last()).toBe(row(1350));
});
