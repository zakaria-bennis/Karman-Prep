// @vitest-environment jsdom
// The connection dropping while Clerk checks the emailed code (use-cut-off.ts).
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const line = vi.hoisted(() => ({ waiting: false }));
vi.mock("@/lib/auth/in-line", () => ({ inLineNow: () => line.waiting }));
import { useCutOff } from "./use-cut-off";

let root: HTMLElement;
let code: HTMLElement;
const online = (is: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(is);
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const checking = (is: boolean) =>
  act(async () => void (code.className = `cl-otpCodeField${is ? " cl-loading" : ""}`));

beforeEach(() => {
  vi.useFakeTimers();
  line.waiting = false;
  root = document.createElement("div");
  root.innerHTML = '<div class="cl-otpCodeField"></div>';
  code = root.firstElementChild as HTMLElement;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const watch = () => {
  const within = { current: root };
  return renderHook(() => useCutOff(within)).result;
};

it("says so a few seconds after the connection is gone, and stops once the code is answered", async () => {
  online(false);
  const cut = watch();
  await checking(true);
  await pass(1000);
  expect(cut.current).toBe(false);
  await pass(4000);
  expect(cut.current).toBe(true);
  await checking(false);
  await pass(500);
  expect(cut.current).toBe(false);
});

it("gives a slow answer twenty seconds, and the wait in line does not count", async () => {
  online(true);
  const cut = watch();
  line.waiting = true;
  await checking(true);
  await pass(60_000);
  expect(cut.current).toBe(false);
  line.waiting = false;
  await pass(19_000);
  expect(cut.current).toBe(false);
  await pass(1500);
  expect(cut.current).toBe(true);
});
