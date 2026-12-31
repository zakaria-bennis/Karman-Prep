// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { classScope } from "@/lib/play/class-scope";
import { endActions } from "./play/end-actions";

const { readPlay } = vi.hoisted(() => ({ readPlay: vi.fn() }));
vi.mock("./play/readPlay", () => ({ readPlay }));

import { lookAgain, practiceOver, useClassPractice, useFollowPractice } from "./classPractice";

const live = (id: string, more = {}) => ({
  ok: true,
  value: {
    id,
    className: "Period 2",
    skillId: "m-percentages",
    left: 600_000,
    done: false,
    ...more,
  },
});
beforeEach(() => readPlay.mockReset());
afterEach(cleanup);

it("brings the skill's page up once, and lets go when the teacher ends it", async () => {
  const open = vi.fn();
  readPlay.mockResolvedValue(live("p1"));
  renderHook(() => useFollowPractice(true, false, open));
  const page = renderHook(() => useClassPractice("m-percentages"));
  await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  expect(open.mock.calls[0][0].skill.name).toBe("Percentages");
  expect(page.result.current?.className).toBe("Period 2");
  expect(practiceOver(classScope("p1"))).toBe(false);
  await act(async () => lookAgain());
  expect(open).toHaveBeenCalledTimes(1);
  // a failed read changes nothing; an answer of "none" is the end of it
  readPlay.mockResolvedValue({ ok: false });
  await act(async () => lookAgain());
  expect(page.result.current).not.toBeNull();
  readPlay.mockResolvedValue({ ok: true, value: null });
  await act(async () => lookAgain());
  expect(page.result.current).toBeNull();
  expect(practiceOver(classScope("p1"))).toBe(true);
});

it("does not pull a student who is done, or who is still being welcomed", async () => {
  const open = vi.fn();
  readPlay.mockResolvedValue(live("p2", { done: true }));
  const { rerender } = renderHook(({ hold }) => useFollowPractice(true, hold, open), {
    initialProps: { hold: true },
  });
  await act(async () => {});
  readPlay.mockResolvedValue(live("p3"));
  await act(async () => lookAgain());
  expect(open).not.toHaveBeenCalled();
  rerender({ hold: false });
  expect(open).toHaveBeenCalledTimes(1);
});

it("asks every 30 seconds, every 10 during a practice until theirs is done, and not out of sight", async () => {
  vi.useFakeTimers();
  try {
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    readPlay.mockResolvedValue({ ok: true, value: null });
    renderHook(() => useFollowPractice(true, false, vi.fn()));
    await pass(29_000);
    expect(readPlay).toHaveBeenCalledTimes(1);
    readPlay.mockResolvedValue(live("p4"));
    await pass(1_500);
    expect(readPlay).toHaveBeenCalledTimes(2);
    await pass(10_000);
    expect(readPlay).toHaveBeenCalledTimes(3);
    const sight = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await pass(60_000);
    expect(readPlay).toHaveBeenCalledTimes(3);
    readPlay.mockResolvedValue(live("p4", { done: true, left: 100_000 }));
    sight.mockRestore();
    document.dispatchEvent(new Event("visibilitychange"));
    await pass(29_000);
    expect(readPlay).toHaveBeenCalledTimes(4);
    await pass(1_500);
    expect(readPlay).toHaveBeenCalledTimes(5);
  } finally {
    vi.useRealTimers();
  }
});

it("brings up a second practice for a student who was done with the first, ended early", async () => {
  vi.useFakeTimers();
  try {
    const open = vi.fn();
    readPlay.mockResolvedValue(live("p5", { done: true }));
    renderHook(() => useFollowPractice(true, false, open));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(open).not.toHaveBeenCalled();
    // the first had ten minutes left on its clock
    readPlay.mockResolvedValue(live("p6"));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(open).toHaveBeenCalledTimes(1);
    expect(practiceOver(classScope("p5"))).toBe(true);
    expect(practiceOver(classScope("p6"))).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it("asks for nothing where there is no school class, and leaves other work alone", async () => {
  renderHook(() => useFollowPractice(false, false, vi.fn()));
  expect(readPlay).not.toHaveBeenCalled();
  expect(practiceOver(classScope("homework"))).toBe(false);
  expect(practiceOver(null)).toBe(false);
});

it("ends a practice with Done alone, and homework as before", () => {
  const can = { done() {}, again() {}, review() {}, practice() {} } as never;
  const buttons = (id: string) =>
    Object.entries(
      endActions({ kind: "review", classWork: id, skillId: "m-percentages" } as never, can)
    ).filter(([, v]) => v);
  expect(buttons("p1").map(([k]) => k)).toEqual(["done"]);
  expect(buttons("homework").length).toBeGreaterThan(1);
});
