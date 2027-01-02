// @vitest-environment jsdom
// A Private student's one move to a later SAT date is asked about before a tap on a date spends it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { moveRuleLine } from "@/lib/plans/keep-pro-words";

const server = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/portal/sat-dates-actions", () => ({
  actionSatDates: server.read,
  actionSaveSatDates: server.save,
}));
const data = vi.hoisted(() => ({ satDates: ["2031-03-08", "2031-05-03"] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./portalData", () => ({ usePortalData: () => data }));

import { SatDates } from "./SettingsSatDates";

const box = (name: RegExp) => screen.getByRole("checkbox", { name });
beforeEach(() => {
  server.save.mockImplementation(async ({ dates }: { dates: string[] }) => ({
    ok: true,
    chosen: dates,
    next: [...dates].sort()[0] ?? null,
    pro: moveRuleLine(true),
    movesFrom: "2031-03-08",
  }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const open = async (pro: string | null) => {
  server.read.mockResolvedValue({
    ok: true,
    chosen: ["2031-03-08"],
    next: "2031-03-08",
    pro,
    movesFrom: pro && "2031-03-08",
  });
  render(<SatDates />);
  await waitFor(() => expect(box(/March 8/)).toBeChecked());
  // the first date off: nothing is moved yet
  fireEvent.click(box(/March 8/));
  await waitFor(() => expect(server.save).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(box(/March 8/)).not.toBeChecked());
};

it("asks first, and keeping the date sends nothing", async () => {
  await open(moveRuleLine(true));
  fireEvent.click(box(/May 3/));
  expect(screen.getByRole("alert")).toHaveTextContent("uses your one move");
  expect(server.save).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Keep my date" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(box(/May 3/)).not.toBeChecked();
  fireEvent.click(box(/May 3/));
  fireEvent.click(screen.getByRole("button", { name: "Move my date" }));
  await waitFor(() => expect(server.save).toHaveBeenLastCalledWith({ dates: ["2031-05-03"] }));
});

it("a student with no such rule is never asked", async () => {
  server.save.mockResolvedValue({ ok: true, chosen: [], next: null, pro: null });
  await open(null);
  fireEvent.click(box(/May 3/));
  expect(screen.queryByRole("alert")).toBeNull();
  await waitFor(() => expect(server.save).toHaveBeenCalledTimes(2));
});

it("asks also when the page was loaded with no date ticked", async () => {
  server.read.mockResolvedValue({
    ok: true,
    chosen: [],
    next: null,
    pro: moveRuleLine(true),
    movesFrom: "2031-03-08",
  });
  render(<SatDates />);
  await waitFor(() => expect(box(/May 3/)).toBeEnabled());
  fireEvent.click(box(/May 3/));
  expect(screen.getByRole("alert")).toHaveTextContent("uses your one move");
  expect(server.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep my date" }));
  // the same date again is no move
  fireEvent.click(box(/March 8/));
  expect(screen.queryByRole("alert")).toBeNull();
  await waitFor(() => expect(server.save).toHaveBeenCalledTimes(1));
});

it("a date that is not on College Board's list can be ticked again after it is taken off", async () => {
  server.read.mockResolvedValue({
    ok: true,
    chosen: ["2031-03-20"],
    next: "2031-03-20",
    pro: null,
  });
  render(<SatDates />);
  await waitFor(() => expect(box(/March 20/)).toBeChecked());
  fireEvent.click(box(/March 20/));
  await waitFor(() => expect(box(/March 20/)).not.toBeChecked());
});

it("dates that did not load are never drawn as not chosen, and come with Try again", async () => {
  server.read.mockResolvedValueOnce({ ok: false, error: "no" });
  render(<SatDates />);
  // while they are on their way a tick would save over them
  for (const day of screen.getAllByRole("checkbox")) expect(day).toBeDisabled();
  await screen.findByText(/didn't load/);
  expect(screen.queryByRole("checkbox")).toBeNull();
  server.read.mockResolvedValue({
    ok: true,
    chosen: ["2031-05-03"],
    next: "2031-05-03",
    pro: null,
  });
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(box(/May 3/)).toBeChecked());
  expect(box(/May 3/)).toBeEnabled();
});

it("a date that did not save says so where it can be read", async () => {
  const seen = vi.fn();
  Element.prototype.scrollIntoView = seen;
  server.read.mockResolvedValue({ ok: true, chosen: [], next: null, pro: null });
  render(<SatDates />);
  await waitFor(() => expect(box(/May 3/)).toBeEnabled());
  server.save.mockResolvedValue({ ok: false, error: "That didn't work. Try again." });
  fireEvent.click(box(/May 3/));
  expect(await screen.findByRole("alert")).toHaveTextContent("didn't work");
  expect(seen).toHaveBeenCalled();
});
