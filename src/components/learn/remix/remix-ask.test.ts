// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { askRemix, forgetRemixes, remixDone, useRemix } from "./remix-ask";

const reply = (body: unknown, blank = "") => ({ text: async () => blank + JSON.stringify(body) });

describe("asking for a remix", () => {
  const fetched = vi.fn();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fetched);
    forgetRemixes();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    fetched.mockReset();
  });

  it("opens one that was there already, at once", async () => {
    fetched.mockResolvedValue(reply({ state: "ready", remixId: "r1" }));
    const open = vi.fn();
    await askRemix("run", "q1", open);
    expect(open).toHaveBeenCalledWith("r1");
  });

  it("waits while one is written, without opening over what the student is doing", async () => {
    let send: (r: unknown) => void = () => undefined;
    fetched.mockReturnValue(new Promise((done) => (send = done)));
    const { result } = renderHook(() => useRemix("q2"));
    const open = vi.fn();
    let asked: Promise<void> = Promise.resolve();
    act(() => void (asked = askRemix("run", "q2", open)));
    expect(result.current.at).toBe("asking");
    await act(async () => vi.advanceTimersByTime(2_000));
    expect(result.current.at).toBe("writing");
    // a second press while it is being written asks for nothing more
    await askRemix("run", "q2", open);
    expect(fetched).toHaveBeenCalledTimes(1);
    await act(async () => {
      send(reply({ state: "ready", remixId: "r2" }, "\n\n\n"));
      await asked;
    });
    expect(result.current).toEqual({ at: "ready", remixId: "r2" });
    expect(open).not.toHaveBeenCalled();
    act(() => remixDone("r2"));
    expect(result.current).toEqual({ at: "idle", again: true });
  });

  it("asks again while an earlier press is still being written", async () => {
    fetched
      .mockResolvedValueOnce(reply({ state: "making" }))
      .mockResolvedValueOnce(reply({ state: "ready", remixId: "r3" }));
    const { result } = renderHook(() => useRemix("q3"));
    await act(async () => {
      const asked = askRemix("run", "q3", () => undefined);
      await vi.advanceTimersByTimeAsync(7_000);
      await asked;
    });
    expect(fetched).toHaveBeenCalledTimes(2);
    expect(result.current.at).toBe("ready");
  });

  it("says when the day's are used, and when it did not work", async () => {
    const { result } = renderHook(() => useRemix("q4"));
    fetched.mockResolvedValueOnce(reply({ state: "limit" }));
    await act(() => askRemix("run", "q4", () => undefined));
    expect(result.current.at).toBe("limit");
    fetched.mockRejectedValueOnce(new Error("offline"));
    await act(() => askRemix("run", "q4", () => undefined));
    expect(result.current.at).toBe("error");
  });
});
