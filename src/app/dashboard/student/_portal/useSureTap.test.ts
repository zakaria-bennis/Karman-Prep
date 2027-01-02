// @vitest-environment jsdom
// Coins go at the second tap, and never at the two taps of one finger.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSureTap } from "./useSureTap";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("asks first, buys at the second tap, and forgets the question after a while", () => {
  const go = vi.fn();
  const { result } = renderHook(() => useSureTap<string>());
  const tap = (id = "rose") => act(() => result.current.tap(id, go));
  tap();
  expect(result.current.asked).toBe("rose");
  act(() => void vi.advanceTimersByTime(150));
  tap();
  expect(go).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(600));
  tap();
  expect(go).toHaveBeenCalledTimes(1);
  expect(result.current.asked).toBeNull();

  // a hand that goes on pressing does not ask for another
  tap();
  expect(result.current.asked).toBeNull();
  act(() => void vi.advanceTimersByTime(1500));
  tap();
  act(() => void vi.advanceTimersByTime(6000));
  expect(result.current.asked).toBeNull();
  tap("blue");
  tap("green");
  expect(result.current.asked).toBe("green");
  expect(go).toHaveBeenCalledTimes(1);
});
