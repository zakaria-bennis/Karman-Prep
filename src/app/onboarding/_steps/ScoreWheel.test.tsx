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

/** A mouse event under its pointer name: jsdom has no PointerEvent of its own on every version. */
const mouse = (type: string, clientY: number, buttons: number) => {
  const e = new MouseEvent(type, { bubbles: true, clientY, buttons, button: 0 });
  Object.assign(e, { pointerId: 1, pointerType: "mouse" });
  act(() => void wheel.dispatchEvent(e));
};

it("drops a drag whose button was let go outside the wheel", () => {
  wheel.setPointerCapture = vi.fn();
  mouse("pointerdown", 100, 1);
  // back over the wheel with no button held: it must not follow the mouse
  mouse("pointermove", 160, 0);
  mouse("pointermove", 220, 0);
  expect(wheel.setPointerCapture).not.toHaveBeenCalled();
  expect(wheel.dataset.drag).toBeUndefined();
  // a real drag still turns it
  mouse("pointerdown", 100, 1);
  mouse("pointermove", 160, 1);
  expect(wheel.setPointerCapture).toHaveBeenCalledOnce();
  expect(wheel.dataset.drag).toBe("");
});
