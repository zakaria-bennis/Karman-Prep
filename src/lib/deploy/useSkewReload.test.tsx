// @vitest-environment jsdom
// The error screens' reload: background only while an out-of-date page reloads, the words when the
// reload never comes (a leave prompt answered "stay"), and never a reload over a quiz or exam.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RELOAD_SETTLE_MS, forgetReloadState, pageReload } from "./skew";
import { useSkewReload } from "./useSkewReload";

const reload = vi.fn();
const chunk = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js"), {
  name: "ChunkLoadError",
});

beforeEach(() => {
  vi.useFakeTimers();
  reload.mockReset();
  pageReload.run = reload;
  sessionStorage.clear();
  forgetReloadState();
  document.body.innerHTML = "";
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useSkewReload", () => {
  it("reloads an out-of-date page and shows only the background meanwhile", () => {
    const { result } = renderHook(() => useSkewReload(chunk, "page"));
    expect(result.current).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shows the words when the reload never comes, instead of an empty background forever", () => {
    const { result } = renderHook(() => useSkewReload(chunk, "page"));
    expect(result.current).toBe(true);
    act(() => {
      vi.advanceTimersByTime(RELOAD_SETTLE_MS);
    });
    expect(result.current).toBe(false);
  });

  it("counts a cut-off server answer on the error screen", () => {
    const { result } = renderHook(() => useSkewReload(new Error("Connection closed."), "page"));
    expect(result.current).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("shows the words at once for an ordinary error", () => {
    const { result } = renderHook(() => useSkewReload(new Error("boom"), "page"));
    expect(result.current).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("never reloads over a quiz or exam that was on screen when the error struck", () => {
    document.body.innerHTML = '<div data-quiz-shell=""></div>';
    const { result } = renderHook(() => useSkewReload(chunk, "page"));
    // the quiz is gone from the page by now; what was on screen when the error struck decides
    document.body.innerHTML = "";
    act(() => undefined);
    expect(result.current).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
