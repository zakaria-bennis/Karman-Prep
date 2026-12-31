// @vitest-environment jsdom
// One booked call from the family's own link: it says when, moves, and cancels only after a second press.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ move: vi.fn(), cancel: vi.fn() }));
vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/app/(site)/call-actions", () => ({
  bookFreeCall: vi.fn(),
  takenCallTimes: async () => [AT],
  moveFreeCall: m.move,
  cancelFreeCall: m.cancel,
}));

import CallKept from "./CallKept";
import { callWords } from "./call-words";

const AT = Date.parse("2026-12-12T12:00:00-06:00");
const w = callWords();
const show = (at: number | null, trouble = false) =>
  act(
    async () =>
      void render(<CallKept today="2026-12-11" w={w} at={at} trouble={trouble} callKey="KEY" />)
  );
const press = (name: string) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const title = () => screen.getByRole("heading").textContent!.replace(/\u00a0/g, " ");

beforeAll(() => {
  // a visitor in Texas, wherever the test runs
  const real = Intl.DateTimeFormat.prototype.resolvedOptions;
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockImplementation(function (
    this: Intl.DateTimeFormat
  ) {
    return { ...real.call(this), timeZone: "America/Chicago" };
  });
  Element.prototype.scrollTo = () => {};
  Element.prototype.scrollBy = () => {};
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("moves the call, its own time still offered", async () => {
  await show(AT);
  expect(title()).toBe("We'll call you at 12 pm on Saturday, December 12.");
  await press(w.kept.move);
  await press(w.kept.move);
  expect(screen.getByRole("alert").textContent).toBe(w.errors.slot);
  const times = within(screen.getByRole("radiogroup", { name: w.pickTime }));
  fireEvent.click(times.getByText("12:15 pm"));
  m.move.mockResolvedValueOnce({ ok: false, error: "taken" }).mockResolvedValueOnce({ ok: true });
  await press(w.kept.move);
  expect(screen.getByRole("alert").textContent).toBe(w.errors.taken);
  await press(w.kept.move);
  expect(m.move).toHaveBeenLastCalledWith("KEY", AT + 15 * 60_000);
  expect(title()).toContain("12:15 pm");
});

it("cancels after a second press", async () => {
  await show(AT);
  await press(w.kept.cancel);
  expect(m.cancel).not.toHaveBeenCalled();
  m.cancel.mockResolvedValueOnce({ ok: true });
  await press(w.kept.sure);
  expect(title()).toBe(w.kept.canceled);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/call");
});

it("says so when the link's call is over", async () => {
  await show(null);
  expect(title()).toBe(w.kept.gone);
});

it("a call that could not be read is not said to be over: they try again", async () => {
  await show(null, true);
  expect(title()).toBe(w.kept.trouble);
  expect(screen.getByRole("button", { name: w.kept.again })).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
});
