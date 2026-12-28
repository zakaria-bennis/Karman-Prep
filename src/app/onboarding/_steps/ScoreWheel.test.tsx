// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScoreWheel } from "./ScoreWheel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let wheel: HTMLElement;

beforeEach(() => {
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

it("passes the mouse wheel to the page at once, with no smooth scroll behind the hand", () => {
  const by = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
  wheel.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, cancelable: true }));
  expect(by).toHaveBeenCalledWith({ top: 120, behavior: "instant" });
});
