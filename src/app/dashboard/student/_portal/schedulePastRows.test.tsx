// @vitest-environment jsdom
// The past sessions on Schedule: only one with a recording opens; a missed one wears a red X where the arrow stands.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn(async () => null) }));
vi.mock("./ScheduleDay", () => ({ default: () => null }));
vi.mock("./SchedulePay", () => ({ default: () => null }));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), from: vi.fn(), set: vi.fn() } }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", async (load) => ({ ...(await load<object>()), calm: () => true }));
vi.mock("./scheduleStore", async (load) => {
  const real = await load<typeof import("./scheduleStore")>();
  const until = "2027-04-05T23:00:00Z";
  const made = (id: string, state: string, recording?: string) => ({
    id,
    start: Date.parse(`2026-12-${id}T23:00:00Z`),
    minutes: 60,
    focus: [],
    state,
    recording: recording && { id: `r${id}`, state: recording, until },
  });
  const account = {
    pack: "private-20",
    bought: 20,
    bonusMinutes: 0,
    latePass: true,
    moves: [],
    sessions: [
      made("10", "done", "ready"),
      made("11", "done", "making"),
      made("12", "missed", "ready"),
      made("13", "done", "none"),
    ],
  };
  return {
    ...real,
    schedule: { ...real.schedule, start: vi.fn() },
    useSchedule: () => ({ account, sync: "later", fresh: [], real: false }),
  };
});
import Schedule from "./Schedule";

it("only a session with a recording is pressed, and the calendar stays for the others", () => {
  window.matchMedia = ((media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = vi.fn();
  render(<Schedule onGo={() => {}} />);
  fireEvent.click(screen.getByRole("tab", { name: "Past" }));
  const list = within(screen.getByRole("region", { name: "Sessions" }));
  const rows = list.getAllByRole("listitem");
  const ends = rows.map((row) => row.querySelector("[data-end]")?.getAttribute("data-end") ?? null);
  // newest first: 13 (nothing recorded), 12 (missed), 11 (on its way), 10 (ready)
  expect(ends).toEqual([null, "missed", null, "play"]);
  expect(rows.map((row) => within(row).queryAllByRole("button").length)).toEqual([0, 0, 0, 1]);
  const pane = screen.getByRole("region", { name: "Booking" });
  expect(rows[2]).toHaveTextContent("Recording on its way");
  expect(within(pane).queryByRole("button", { name: "Open Homework" })).toBeNull();
  fireEvent.click(within(rows[3]).getByRole("button"));
  expect(within(pane).getByRole("button", { name: "Open Homework" })).toBeVisible();
});
