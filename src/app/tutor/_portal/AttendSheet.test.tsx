// @vitest-environment jsdom
// Taking a class's attendance: leaving with marks not saved asks first, only what was changed is sent as
// changed, and Save stays in sight when it fails. Invented names only.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const save = vi.hoisted(() => vi.fn());
const day = vi.hoisted(() => vi.fn());
vi.mock("./teach-actions", () => ({ actionSaveAttendance: save, actionClassDay: day }));
import { AttendSheet } from "./AttendSheet";
import { Said } from "./keptFocus";

const member = (id: string, name: string) => ({
  ...{ id, name, first: name.split(" ")[0] },
  absent: 0,
});
const OF = {
  id: "k1",
  start: new Date(2026, 11, 28, 16).toISOString(),
  who: "Monday class",
};
const DAY = {
  held: true,
  members: [member("a", "Ana Test"), member("b", "Ben Test")],
  marks: { a: false, b: true },
};
const show = async () => {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  render(
    <>
      <AttendSheet of={OF} readOnly={false} onClose={onClose} onSaved={onSaved} />
      <Said />
    </>
  );
  await waitFor(() => expect(screen.queryByText("Opening")).toBeNull());
  return { onClose, onSaved };
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const reloadAsks = () => {
  const e = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(e);
  return e.defaultPrevented;
};

beforeEach(() => {
  save.mockReset().mockResolvedValue({ ok: true });
  day.mockReset().mockResolvedValue({ ok: true, value: DAY });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(async () => {
  cleanup();
  // the sheet's own step in the browser's history is taken back a moment later
  await new Promise((r) => setTimeout(r, 30));
  vi.unstubAllGlobals();
});

it("says which class it is, and its day and hour", async () => {
  await show();
  expect(screen.getByRole("heading")).toHaveTextContent(/^Monday class, .+, 4:00 PM$/);
});

it("closes at once when nothing was changed", async () => {
  const { onClose } = await show();
  expect(reloadAsks()).toBe(false);
  press("Close");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("asks before marks are lost, by the x, Escape, Back or a reload", async () => {
  const { onClose } = await show();
  press("Ben Test: here");
  expect(reloadAsks()).toBe(true);
  for (const leave of [
    () => press("Close"),
    () => fireEvent.keyDown(window, { key: "Escape" }),
    () => window.history.back(),
  ]) {
    leave();
    expect(await screen.findByText("Who missed it isn't saved yet.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    press("Go back");
    // and the marks are still there
    expect(screen.getByRole("button", { name: "Ben Test: missed it" })).toBeInTheDocument();
  }
  press("Close");
  press("Leave without saving");
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();
});

it("says whom they changed, so another page's marks stand", async () => {
  const { onSaved } = await show();
  press("Ben Test: here");
  press("Save");
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith(["a", "b"]));
  expect(save).toHaveBeenCalledWith({ sessionId: "k1", missed: ["a", "b"], changed: ["b"] });
  // said out loud: the sheet only closes
  expect(await screen.findByText("Attendance saved.")).toBeInTheDocument();
});

it("keeps Save in sight when it fails", async () => {
  const real = Element.prototype.scrollIntoView;
  const shown: Element[] = [];
  Element.prototype.scrollIntoView = function () {
    shown.push(this);
  };
  try {
    save.mockRejectedValue(new Error("offline"));
    await show();
    press("Save");
    expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
    expect(shown.at(-1)).toHaveTextContent("Save");
  } finally {
    Element.prototype.scrollIntoView = real;
  }
});

it("with nobody in it, asks only whether it was held, and not again once it is said", async () => {
  day.mockResolvedValue({ ok: true, value: { members: [], marks: {}, held: false } });
  const { onSaved } = await show();
  press("The class was held");
  await waitFor(() => expect(onSaved).toHaveBeenCalledWith([]));
  expect(save).toHaveBeenCalledWith({ sessionId: "k1", missed: [], changed: [], held: true });
  cleanup();
  day.mockResolvedValue({ ok: true, value: { members: [], marks: {}, held: true } });
  await show();
  expect(screen.getByText("Nobody was in this class. It was held.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "The class was held" })).toBeNull();
});

it("says why it did not open, and tries again", async () => {
  day.mockResolvedValueOnce({ ok: false, error: "That didn't load. Try again." });
  await show();
  press("Try again");
  expect(await screen.findByRole("button", { name: "Ben Test: here" })).toBeInTheDocument();
});
