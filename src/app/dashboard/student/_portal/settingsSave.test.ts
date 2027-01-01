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

describe("a failed save after review (2026-12-09)", () => {
  it("never sends an earlier choice over a later one that was saved", async () => {
    vi.useFakeTimers();
    const sent: Record<string, unknown>[] = [];
    const answers: ((ok: boolean) => void)[] = [];
    saveSettingsWith(
      (patch) =>
        new Promise((done, fail) => {
          sent.push(patch);
          answers.push((ok) => (ok ? done({ ok: true }) : fail(new TypeError("Load failed"))));
        })
    );
    // dark goes out and waits; then light goes out and is saved; then dark fails
    setSetting("showClock", false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    setSetting("showClock", true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    await act(async () => {
      answers[1](true);
      answers[0](false);
      await vi.advanceTimersByTimeAsync(0);
    });
    // the next, unrelated change carries only itself
    setSetting("angle", "deg");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(sent.at(-1)).toEqual({ angle: "deg" });
    expect(sent.filter((p) => "showClock" in p).map((p) => p.showClock)).toEqual([false, true]);
  });

  it("is tried once more on its own when nothing else changes", async () => {
    vi.useFakeTimers();
    const sent: Record<string, unknown>[] = [];
    let fail = true;
    saveSettingsWith(async (patch) => {
      sent.push(patch);
      if (fail) throw new TypeError("Load failed");
      return { ok: true };
    });
    const { result } = renderHook(() => useSettingsFailed());
    setSetting("showClock", false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(result.current).toBe(true);
    fail = false;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100);
    });
    expect(sent).toEqual([{ showClock: false }, { showClock: false }]);
    expect(result.current).toBe(false);
  });

  it("is tried on its own only once", async () => {
    vi.useFakeTimers();
    let tries = 0;
    saveSettingsWith(async () => {
      tries += 1;
      throw new TypeError("Load failed");
    });
    setSetting("showClock", false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20000);
    });
    expect(tries).toBe(2);
  });

  it("goes out when the line is back, and Settings stops saying it did not save", async () => {
    vi.useFakeTimers();
    let down = true;
    const sent: Record<string, unknown>[] = [];
    saveSettingsWith(async (patch) => {
      if (down) throw new TypeError("Load failed");
      sent.push(patch);
      return { ok: true };
    });
    const { result } = renderHook(() => useSettingsFailed());
    setSetting("extraTime", 1.5);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20000);
    });
    expect(result.current).toBe(true);
    down = false;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(sent).toEqual([expect.objectContaining({ extraTime: 1.5 })]);
    expect(result.current).toBe(false);
  });
});
