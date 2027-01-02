// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { moveBegins } from "@/lib/student/moving";
import { useBackCloses } from "./play/backCloses";
import { takeOwed, useFreshPage } from "./useFreshPage";
import { useNewDay } from "./useNewDay";

beforeEach(() => {
  router.replace.mockReset();
  takeOwed();
  window.history.pushState(null, "", "/dashboard/student?page=library");
  moveBegins("/dashboard/student?page=library");
});

// A refresh after a move that only wrote the address can load the whole page anew (useFreshPage.ts)
it("reads the page again at the address the student clicked to, never with a refresh", () => {
  const { result } = renderHook(() => useFreshPage());
  window.history.pushState(null, "", "/dashboard/student?page=library&subject=math");
  result.current();
  expect(router.replace).toHaveBeenCalledWith("/dashboard/student?page=library&subject=math", {
    scroll: false,
  });
  expect(router.refresh).not.toHaveBeenCalled();
});

// Asked for while the browser still stepped back over the closed quiz, the new numbers came and were thrown away
it("waits until the closed quiz's step has been taken back", async () => {
  const quiz = renderHook(() => useBackCloses(() => undefined));
  const { result } = renderHook(() => useFreshPage());
  let asked = 0;
  router.replace.mockImplementation(
    () => (asked = (window.history.state?.kpPlay as boolean) ? 1 : 2)
  );
  result.current();
  quiz.unmount();
  expect(router.replace).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1));
  expect(asked).toBe(2);
});

/** A quiz closes, asks for the new numbers, and the student does `next` before its step is taken back. */
async function closeAnd(next: () => void) {
  const quiz = renderHook(() => useBackCloses(() => undefined));
  const { result } = renderHook(() => useFreshPage());
  result.current();
  next();
  quiz.unmount();
  await new Promise((r) => setTimeout(r, 1400));
}

it("never pulls a student back who has pressed a link meanwhile, and reads the numbers when they return", async () => {
  await closeAnd(() => moveBegins("/learn/strategy/rw-transitions"));
  expect(router.replace).not.toHaveBeenCalled();
  // the move came to its end, and the portal is opened again
  moveBegins("/dashboard/student?page=library");
  const portal = renderHook(() => useNewDay(undefined));
  expect(router.replace).toHaveBeenCalledTimes(1);
  portal.unmount();
  renderHook(() => useNewDay(undefined));
  expect(router.replace).toHaveBeenCalledTimes(1);
});

it("leaves alone the page that the student has since opened", async () => {
  await closeAnd(() => window.history.pushState(null, "", "/learn/exam"));
  expect(router.replace).not.toHaveBeenCalled();
  expect(takeOwed()).toBe(true);
});

it("another tab of the portal is not another page: it gets its new numbers", async () => {
  await closeAnd(() => window.history.pushState(null, "", "/dashboard/student?page=progress"));
  expect(router.replace).toHaveBeenCalledWith("/dashboard/student?page=progress", {
    scroll: false,
  });
});

it("does nothing once the whole page is gone", async () => {
  const quiz = renderHook(() => useBackCloses(() => undefined));
  const { result } = renderHook(() => useFreshPage());
  result.current();
  vi.stubGlobal("window", undefined);
  const failed = vi.fn();
  process.once("uncaughtException", failed);
  await new Promise((r) => setTimeout(r, 1400));
  process.off("uncaughtException", failed);
  vi.unstubAllGlobals();
  quiz.unmount();
  expect(failed).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});

it("a move that never came stops nothing for good", async () => {
  moveBegins("/learn/exam");
  const real = Date.now;
  const clock = vi.spyOn(Date, "now").mockImplementation(() => real() + 16_000);
  renderHook(() => useFreshPage()).result.current();
  await vi.waitFor(() => expect(router.replace).toHaveBeenCalledTimes(1), { timeout: 3000 });
  clock.mockRestore();
});
