// @vitest-environment jsdom
// My notes typed while the connection is gone: they are sent when it returns, sent again by themselves,
// still there when the tutor comes back to the page, and the browser asks before they are thrown away.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("./teach-actions", () => ({ actionSaveNote: h.save }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => ({ readOnly: false }),
}));

import { MyNotes } from "./StudentPanels";

const v = (clerkId: string) => ({ clerkId, first: "Ava", myNote: "Old" });
const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Whether the browser would ask before the tab closes. */
const asks = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
const offline = () => h.save.mockRejectedValue(new TypeError("Load failed"));
const online = () => h.save.mockResolvedValue({ ok: true, value: undefined });

beforeEach(() => {
  vi.useFakeTimers();
  h.save.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("sends what was typed offline as soon as the connection is back", async () => {
  offline();
  render(<MyNotes v={v("a")} />);
  expect(asks()).toBe(false);
  type("New");
  await pass(1000);
  expect(screen.getByRole("status")).toHaveTextContent("That didn't save.");
  expect(asks()).toBe(true);
  online();
  h.save.mockClear();
  await act(async () => void window.dispatchEvent(new Event("online")));
  expect(h.save).toHaveBeenCalledExactlyOnceWith({ studentClerkId: "a", body: "New" });
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
  expect(asks()).toBe(false);
});

it("tries again by itself, and at once from the button", async () => {
  offline();
  render(<MyNotes v={v("b")} />);
  type("New");
  await pass(1000);
  await pass(5000);
  expect(h.save).toHaveBeenCalledTimes(2);
  online();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
  expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  h.save.mockClear();
  await pass(120_000);
  expect(h.save).not.toHaveBeenCalled();
});

it("does not keep asking after a refusal", async () => {
  h.save.mockResolvedValue({ ok: false, error: "That didn't save. Try again." });
  render(<MyNotes v={v("c")} />);
  type("New");
  await pass(120_000);
  expect(h.save).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  // leave nothing unsaved behind for the next test
  online();
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Try again" })));
});

it("keeps the words when the tutor leaves the page and comes back, each student's own", async () => {
  offline();
  const { unmount } = render(<MyNotes v={v("d")} />);
  type("New");
  await pass(1000);
  unmount();
  await pass(0);
  const other = render(<MyNotes v={v("e")} />);
  expect(box()).toHaveValue("Old");
  other.unmount();
  online();
  h.save.mockClear();
  render(<MyNotes v={v("d")} />);
  expect(box()).toHaveValue("New");
  await pass(0);
  expect(h.save).toHaveBeenCalledExactlyOnceWith({ studentClerkId: "d", body: "New" });
  expect(asks()).toBe(false);
});

it("saves the newest words when more is typed while a save is on its way", async () => {
  let answer = (_: unknown) => {};
  h.save.mockImplementationOnce(() => new Promise((done) => (answer = done)));
  render(<MyNotes v={v("f")} />);
  type("One");
  await pass(1000);
  type("One two");
  online();
  await act(async () => answer({ ok: true }));
  await pass(1000);
  expect(h.save).toHaveBeenLastCalledWith({ studentClerkId: "f", body: "One two" });
  expect(h.save).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
});

it("goes on trying after the tutor has left the page, and never over newer words", async () => {
  offline();
  const { unmount } = render(<MyNotes v={v("g")} />);
  type("New");
  await pass(1000);
  unmount();
  await pass(0);
  h.save.mockClear();
  online();
  await act(async () => void window.dispatchEvent(new Event("online")));
  expect(h.save).toHaveBeenCalledExactlyOnceWith({ studentClerkId: "g", body: "New" });
  expect(asks()).toBe(false);

  offline();
  const again = render(<MyNotes v={v("h")} />);
  type("Older");
  await pass(1000);
  again.unmount();
  await pass(0);
  render(<MyNotes v={v("h")} />);
  type("Newer");
  online();
  h.save.mockClear();
  await act(async () => void window.dispatchEvent(new Event("online")));
  await pass(120_000);
  expect(h.save.mock.calls.map(([sent]) => sent.body)).toEqual(["Newer"]);
});

it("says so when the notes have reached the most they hold", () => {
  online();
  render(<MyNotes v={v("full")} />);
  type("a".repeat(3999));
  expect(screen.queryByText(/characters/)).toBeNull();
  type("a".repeat(4000));
  expect(screen.getByText(/4,000 characters/)).toBeInTheDocument();
});
