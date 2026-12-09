// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useShortcuts } from "./use-shortcuts";

const press = (init: KeyboardEventInit) => {
  const e = new KeyboardEvent("keydown", { cancelable: true, ...init });
  window.dispatchEvent(e);
  return e;
};

describe("quiz keyboard shortcuts", () => {
  it("the arrows go back and on", () => {
    const back = vi.fn();
    const next = vi.fn();
    renderHook(() => useShortcuts({ back, next }));
    expect(press({ key: "ArrowRight" }).defaultPrevented).toBe(true);
    press({ key: "ArrowLeft" });
    expect(next).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("Shift and an arrow are left to the browser, which grows the selection", () => {
    const back = vi.fn();
    const next = vi.fn();
    renderHook(() => useShortcuts({ back, next }));
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"])
      expect(press({ key, shiftKey: true }).defaultPrevented).toBe(false);
    expect(next).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
  });
});
