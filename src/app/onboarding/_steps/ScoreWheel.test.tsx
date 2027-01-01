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

it("keeps a typed score at once, while the wheel is still on its way to it", () => {
  const said = vi.fn();
  act(() => root.render(<ScoreWheel label="Your goal" value="1000" onChange={said} />));
  wheel.scrollTo = (() => {}) as unknown as typeof wheel.scrollTo;
  Object.defineProperty(wheel.firstElementChild, "offsetHeight", { value: 50 });
  for (const k of "1550")
    act(() => void wheel.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })));
  expect(said).toHaveBeenLastCalledWith("1550");
  // the scores it passes on the way are not answers; a hand on the wheel makes them answers again
  const pass = (score: number) => {
    wheel.scrollTop = ((1600 - score) / 10) * 50;
    act(() => void wheel.dispatchEvent(new Event("scroll", { bubbles: true })));
  };
  pass(1200);
  expect(said).toHaveBeenLastCalledWith("1550");
  act(() => void wheel.dispatchEvent(new WheelEvent("wheel", { deltaY: 9, bubbles: true })));
  pass(1210);
  expect(said).toHaveBeenLastCalledWith("1210");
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

it("takes the cursor from a score that is pressed, so Enter after a typed one does not press it again", () => {
  wheel.scrollTo = (() => {}) as unknown as typeof wheel.scrollTo;
  const score = [...wheel.querySelectorAll("button")].find((b) => b.textContent === "1200")!;
  score.focus();
  act(() => score.click());
  expect(document.activeElement).toBe(wheel);
});

it("puts a typed number the wheel does not have at its nearest end", () => {
  const said = vi.fn();
  act(() => root.render(<ScoreWheel label="Your goal" value="1380" min={1190} onChange={said} />));
  wheel.scrollTo = (() => {}) as unknown as typeof wheel.scrollTo;
  const now = vi.spyOn(Date, "now");
  let at = 100_000;
  const type = (digits: string) => {
    now.mockReturnValue((at += 10_000));
    for (const key of digits)
      act(() => void wheel.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
    return said.mock.lastCall?.[0];
  };
  expect(type("9999")).toBe("1600");
  expect(type("900")).toBe("1190");
  expect(type("1100")).toBe("1190");
  expect(type("1700")).toBe("1600");
  expect(type("1450")).toBe("1450");
});
