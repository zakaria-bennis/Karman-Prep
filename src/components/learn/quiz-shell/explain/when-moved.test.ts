// @vitest-environment jsdom
// While the words move, the marks' layer says so, and its lines are not seen where the words no longer are.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { whenMoved } from "./when-moved";

let top = 0;
const frames = (n: number) => vi.advanceTimersByTime(n * 16);

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["performance", "requestAnimationFrame", "cancelAnimationFrame", "setTimeout"],
  });
  top = 0;
});
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

it("says the words are moving until the marks are drawn where they came to rest", () => {
  document.body.innerHTML = `<div id="pane"><p data-ink-block="stem"></p><i></i></div>`;
  const pane = document.querySelector<HTMLElement>("#pane")!;
  const layer = pane.querySelector("i")!;
  pane.querySelector("p")!.getBoundingClientRect = () => new DOMRect(0, top, 100, 20);
  const moved = vi.fn();
  const stop = whenMoved(pane, layer, moved);
  const moving = () => layer.hasAttribute("data-moving");
  // from the first moment, while the explanation is still sliding in
  expect(moving()).toBe(true);
  top = 10;
  frames(1);
  expect(moving()).toBe(true);
  expect(moved).not.toHaveBeenCalled();
  frames(6);
  expect(moved).toHaveBeenCalledOnce();
  expect(moving()).toBe(false);

  top = 40;
  window.dispatchEvent(new Event("resize"));
  frames(1);
  expect(moving()).toBe(true);
  expect(moved).toHaveBeenCalledOnce();
  frames(6);
  expect(moved).toHaveBeenCalledTimes(2);
  expect(moving()).toBe(false);
  stop();
});
