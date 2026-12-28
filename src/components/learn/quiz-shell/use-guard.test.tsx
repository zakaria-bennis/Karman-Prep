// @vitest-environment jsdom
// The question hides when a mouse leaves the window, and never because a phone's keyboard opened.
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useGuard } from "./use-guard";

const pointer = (type: string, pointerType: string) =>
  act(() => {
    window.dispatchEvent(Object.assign(new Event(type), { pointerType }));
  });
const goneOut = () =>
  act(() => {
    document.documentElement.dispatchEvent(new MouseEvent("mouseleave", { clientY: 712 }));
  });

it("hides the question from a mouse that left, not from a finger that is typing", () => {
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const { result } = renderHook(() => useGuard({ enabled: true }));

  pointer("pointerdown", "touch");
  goneOut();
  expect(result.current).toBe(false);

  pointer("pointermove", "mouse");
  goneOut();
  expect(result.current).toBe(true);
});

it("still hides from a finger when the page itself is left", () => {
  const { result } = renderHook(() => useGuard({ enabled: true }));
  pointer("pointerdown", "touch");
  act(() => {
    window.dispatchEvent(new Event("blur"));
  });
  expect(result.current).toBe(true);
});
