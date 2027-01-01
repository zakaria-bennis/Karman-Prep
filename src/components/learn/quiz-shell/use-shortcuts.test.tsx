// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { ANSWER_BOX_ID } from "@/lib/quiz/answer-box";
import { useShortcuts } from "./use-shortcuts";

const press = (init: KeyboardEventInit) => {
  const e = new KeyboardEvent("keydown", { cancelable: true, ...init });
  window.dispatchEvent(e);
  return e;
};

describe("quiz keyboard shortcuts", () => {
  it("C picks the answer where there are choices, and opens the calculator where there are none", () => {
    const calculator = vi.fn();
    let choices = true;
    const pick = vi.fn(() => choices);
    renderHook(() => useShortcuts({ pick, calculator }));
    press({ key: "c" });
    expect(pick).toHaveBeenCalledWith("C");
    expect(calculator).not.toHaveBeenCalled();
    choices = false;
    expect(press({ key: "c" }).defaultPrevented).toBe(true);
    expect(calculator).toHaveBeenCalledTimes(1);
    // nothing else is on A, B or D
    expect(press({ key: "a" }).defaultPrevented).toBe(false);
  });

  it("C works from inside the box of a typed answer, which takes no letters, and from no other", () => {
    const calculator = vi.fn();
    renderHook(() => useShortcuts({ pick: () => false, calculator }));
    const type = (id: string, init: KeyboardEventInit) => {
      const input = document.createElement("input");
      input.id = id;
      document.body.append(input);
      input.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })
      );
      input.remove();
    };
    type("a-note", { key: "c" });
    type(ANSWER_BOX_ID, { key: "c", metaKey: true });
    expect(calculator).not.toHaveBeenCalled();
    type(ANSWER_BOX_ID, { key: "c" });
    expect(calculator).toHaveBeenCalledTimes(1);
  });

  it("Enter sends from the box of a typed answer, and once graded the arrows turn the page there", () => {
    const submit = vi.fn();
    const next = vi.fn();
    renderHook(() => useShortcuts({ submit, next }));
    const box = document.createElement("input");
    box.id = ANSWER_BOX_ID;
    document.body.append(box);
    box.focus();
    const key = (init: KeyboardEventInit) =>
      box.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    key({ key: "ArrowRight" });
    expect(next).not.toHaveBeenCalled();
    key({ key: "Enter" });
    key({ key: "Enter", repeat: true });
    expect(submit).toHaveBeenCalledTimes(1);
    box.readOnly = true;
    key({ key: "ArrowRight" });
    expect(next).toHaveBeenCalledTimes(1);
    box.remove();
  });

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
