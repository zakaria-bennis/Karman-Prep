// @vitest-environment jsdom
// A choice that failed to save is said on Settings and goes out again with the next change; it is
// never left looking saved (sweep, 2026-12-09).
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { saveSettingsWith, setSetting, useSettingsFailed } from "./settingsStore";

afterEach(() => {
  saveSettingsWith(null);
  vi.useRealTimers();
});

describe("a choice that does not save", () => {
  it("is said, sent again with the next change, and cleared once a save goes through", async () => {
    vi.useFakeTimers();
    const sent: Record<string, unknown>[] = [];
    let fail = true;
    saveSettingsWith(async (patch) => {
      sent.push(patch);
      if (fail) throw new TypeError("Load failed");
      return { ok: true };
    });
    const { result } = renderHook(() => useSettingsFailed());
    expect(result.current).toBe(false);

    setSetting("showClock", false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(result.current).toBe(true);

    fail = false;
    setSetting("angle", "deg");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    // the lost choice went out again with the new one
    expect(sent.at(-1)).toEqual({ showClock: false, angle: "deg" });
    expect(result.current).toBe(false);
  });

  it("is said when the server refuses it", async () => {
    vi.useFakeTimers();
    saveSettingsWith(async () => ({ ok: false, error: "Refused" }));
    const { result } = renderHook(() => useSettingsFailed());
    setSetting("showClock", true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(result.current).toBe(true);
  });
});
