// @vitest-environment jsdom
// A page left open reads the sessions again when Join opens, so a session the tutor moved or canceled, or a link they
// added, is there at its hour; while there is no link it looks every minute. Made-up people.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ read: vi.fn(), real: null as unknown }));
vi.mock("./useFreshPage", () => ({ useFreshPage: () => h.read }));
vi.mock("./portalData", () => ({
  usePortalData: () => ({ schedule: h.real }),
  useToday: () => new Date("2027-01-06T00:00:00"),
}));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("./SchedulePay", () => ({ default: () => null }));
vi.mock("./SchedulePhoto", () => ({ default: () => null }));
vi.mock("./ScheduleBook", () => ({ default: () => null }));
vi.mock("@/app/dashboard/calendar-feed-actions", () => ({
  getCalendarFeedLinks: () => new Promise(() => {}),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("gsap", () => ({ default: { to: vi.fn(), fromTo: vi.fn(), from: vi.fn(), set: vi.fn() } }));
vi.mock("./HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("./homeworkMotion", async (load) => ({ ...(await load<object>()), calm: () => true }));

import Schedule from "./Schedule";

const START = Date.parse("2027-01-06T22:00:00Z");
const MIN = 60_000;
const page = (joinUrl?: string) => ({
  account: {
    pack: "private-20",
    bought: 20,
    bonusMinutes: 0,
    latePass: true,
    moves: [],
    sessions: [{ id: "b1", start: START, minutes: 60, focus: [], state: "booked", joinUrl }],
  },
  tutor: { name: "Priya Shah", clerkId: "t", eventTypeId: null },
  satDay: null,
});
const pass = (minutes: number) => {
  for (let i = 0; i < minutes; i += 1) act(() => void vi.advanceTimersByTime(MIN));
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START - 8 * MIN);
  h.read.mockClear();
  window.matchMedia = ((media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("reads the sessions again once, when Join opens", () => {
  h.real = page("https://zoom.us/j/1");
  render(<Schedule onGo={() => {}} />);
  pass(2);
  expect(h.read).not.toHaveBeenCalled();
  pass(2);
  expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
  expect(h.read).toHaveBeenCalledOnce();
  pass(20);
  expect(h.read).toHaveBeenCalledOnce();
});

it("looks every minute for a link that is not there, until it is", () => {
  h.real = page();
  const { rerender } = render(<Schedule onGo={() => {}} />);
  pass(6);
  const looks = h.read.mock.calls.length;
  expect(looks).toBeGreaterThanOrEqual(3);
  h.real = page("https://zoom.us/j/1");
  rerender(<Schedule onGo={() => {}} />);
  pass(5);
  expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
  expect(h.read).toHaveBeenCalledTimes(looks);
});
