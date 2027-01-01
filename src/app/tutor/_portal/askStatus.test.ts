// A status asked for over a connection that died is given up, and can be tried again.
import { afterEach, expect, it, vi } from "vitest";
import { askDraft, askOwnStatus } from "./askStatus";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ["a draft", () => askDraft({ bookingId: "b1" })],
  ["an outside tutor's status", () => askOwnStatus({ sessionId: "s1" })],
])("gives up on %s", async (_, ask) => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    (_url: string, { signal }: RequestInit) =>
      new Promise((_done, stop) => signal!.addEventListener("abort", () => stop(new Error("late"))))
  );
  const late = vi.fn();
  ask().catch(late);
  await vi.advanceTimersByTimeAsync(44_999);
  expect(late).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(late).toHaveBeenCalled();
});
