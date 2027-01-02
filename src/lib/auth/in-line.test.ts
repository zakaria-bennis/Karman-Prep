// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { patient, useInLine, waitFor } from "./in-line";

const SIGN_IN = "https://clerk.example.com/v1/client/sign_ins?_method=POST";
const full = () => new Response("{}", { status: 429 });
const ok = () => new Response("{}", { status: 200 });
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a class that signs in together", () => {
  it("waits, says so, asks again with the same words, and goes on by itself", async () => {
    const asked = vi
      .fn()
      .mockResolvedValueOnce(full())
      .mockResolvedValueOnce(full())
      .mockResolvedValue(ok());
    vi.stubGlobal("fetch", asked);
    const line = renderHook(() => useInLine());
    expect(line.result.current).toBe(false);
    const answer = window.fetch(SIGN_IN, { method: "POST", body: "identifier=ada" });
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(line.result.current).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(asked).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(40_000));
    expect((await answer).status).toBe(200);
    expect(asked.mock.calls).toEqual(
      Array(3).fill([SIGN_IN, { method: "POST", body: "identifier=ada" }])
    );
    expect(line.result.current).toBe(false);
    line.unmount();
    expect(window.fetch).toBe(asked);
  });

  it("lets the answer through after four tries", async () => {
    const asked = vi.fn(async () => full());
    const answer = patient(asked)(SIGN_IN);
    await vi.advanceTimersByTimeAsync(70_000);
    expect((await answer).status).toBe(429);
    expect(asked).toHaveBeenCalledTimes(4);
  });

  it("leaves every other request and every other answer alone", async () => {
    const asked = vi.fn(async () => full());
    expect((await patient(asked)("/api/lead")).status).toBe(429);
    const wrong = vi.fn(async () => new Response("{}", { status: 422 }));
    expect((await patient(wrong)(SIGN_IN)).status).toBe(422);
    expect(asked).toHaveBeenCalledOnce();
    expect(wrong).toHaveBeenCalledOnce();
  });

  it("does not send a whole class back at the same second", () => {
    expect(waitFor(null, 0)).toBe(10_000);
    expect(waitFor(null, 1)).toBe(20_000);
    expect(waitFor("30", 0.5)).toBe(35_000);
    expect(waitFor("9999", 0)).toBe(60_000);
  });
});
