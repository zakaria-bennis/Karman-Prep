// @vitest-environment jsdom
// A page left open reads the sessions again when Join opens, so a session the tutor moved or canceled, or a link they
// added, is there at its hour; while there is no link it looks every minute. Made-up people.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ read: vi.fn(), real: null as unknown, ended: vi.fn() }));
vi.mock("./session-actions", () => ({ sessionEnded: h.ended }));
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
let made = 0;
/** Each its own session: the page remembers which were joined. */
const page = (joinUrl?: string, id = `b${(made += 1)}`) => ({
  account: {
    pack: "private-20",
    bought: 20,
    bonusMinutes: 0,
    latePass: true,
    moves: [],
    sessions: [{ id, start: START, minutes: 60, focus: [], state: "booked", joinUrl }],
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
  h.ended.mockReset().mockResolvedValue(false);
  window.matchMedia = ((media: string) => ({
    matches: true,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("reads the sessions again when Join opens, and each minute until it is pressed", () => {
  h.real = page("https://zoom.us/j/1");
  render(<Schedule onGo={() => {}} />);
  pass(2);
  expect(h.read).not.toHaveBeenCalled();
  pass(2);
  const join = screen.getByRole("button", { name: "Join" });
  expect(join).toBeEnabled();
  pass(3);
  const looks = h.read.mock.calls.length;
  expect(looks).toBeGreaterThanOrEqual(3);
  vi.spyOn(window, "open").mockReturnValue(null);
  act(() => join.click());
  pass(20);
  expect(h.read).toHaveBeenCalledTimes(looks);
});

it("once joined, reads again when the student comes back to the page, and an ended session has no Join", () => {
  h.real = page("https://zoom.us/j/1", "came back");
  const { rerender } = render(<Schedule onGo={() => {}} />);
  pass(4);
  vi.spyOn(window, "open").mockReturnValue(null);
  act(() => screen.getByRole("button", { name: "Join" }).click());
  const looks = h.read.mock.calls.length;
  const seen = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  const turn = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));
  turn();
  pass(20);
  expect(h.read).toHaveBeenCalledTimes(looks);
  seen.mockReturnValue("visible");
  turn();
  expect(h.read).toHaveBeenCalledTimes(looks + 1);
  const ended = page("https://zoom.us/j/1", "came back");
  ended.account.sessions[0].state = "done";
  h.real = ended;
  rerender(<Schedule onGo={() => {}} />);
  expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
});

describe("a session of an outside tutor's", () => {
  const outside = (hours: number, joinUrl?: string) => ({
    ...{ id: `o${hours}`, start: START + hours * 60 * MIN, minutes: 60, focus: [] },
    ...{ state: "booked", joinUrl, outside: "Joan" },
  });

  it("is the next one on its card, joined there, with no Move or Cancel and no hours", () => {
    h.real = { ...page("https://zoom.us/j/1"), outside: [outside(-1, "https://zoom.us/j/9")] };
    const opened = vi.spyOn(window, "open").mockReturnValue(null);
    vi.setSystemTime(START - 62 * MIN);
    render(<Schedule onGo={() => {}} />);
    const card = screen.getByRole("region", { name: "Next session" });
    expect(card).toHaveTextContent("With Joan");
    expect(screen.queryByRole("button", { name: "Move" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    act(() => screen.getByRole("button", { name: "Join" }).click());
    expect(opened.mock.calls[0][0]).toBe("https://zoom.us/j/9");
    expect(screen.getByLabelText("Hours")).toHaveTextContent("19");
  });

  it("is on the list with nothing to open, and without a link their Karman tutor is not asked for it", () => {
    h.real = { ...page("https://zoom.us/j/1"), outside: [{ ...outside(24), minutes: 45 }] };
    const { unmount } = render(<Schedule onGo={() => {}} />);
    const row = screen.getByRole("region", { name: "Sessions" }).querySelector("li")!;
    expect(row).toHaveTextContent("With Joan");
    expect(row).toHaveTextContent("45 min");
    expect(row.querySelector("button")).toBeNull();
    unmount();
    vi.setSystemTime(START + 24 * 60 * MIN);
    render(<Schedule onGo={() => {}} />);
    expect(screen.getByText("This session has no link yet. Ask Joan for it.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Message/ })).toBeNull();
  });
});

const room = (n: number) => `https://zoom.us/j/${n}`;
const settle = async (minutes: number) => {
  for (let i = 0; i < minutes; i += 1)
    await act(async () => void (await vi.advanceTimersByTimeAsync(MIN)));
};
/** How many Join buttons can be pressed. */
const joins = () =>
  screen
    .queryAllByRole("button", { name: "Join" })
    .filter((b) => !(b as HTMLButtonElement).disabled).length;

describe("past its end", () => {
  const at = async (minutes: number) => {
    vi.setSystemTime(START + minutes * MIN);
    render(<Schedule onGo={() => {}} />);
    await settle(0);
    await act(async () => {});
  };

  it("Join stays at each minute while it is still held, 15 at most, and the hours do not change", async () => {
    h.ended.mockResolvedValue(false);
    h.real = page(room(1));
    await at(58);
    const seen: number[] = [];
    for (let m = 58; m < 80; m += 1) {
      seen.push(joins());
      await settle(1);
    }
    expect(seen).toEqual([...Array(17).fill(1), ...Array(5).fill(0)]);
    expect(screen.getByLabelText("Hours")).toHaveTextContent("19");
  });

  it("Join goes once the tutor has ended it", async () => {
    h.ended.mockResolvedValue(false);
    h.real = page(room(1));
    await at(59);
    await settle(4);
    expect(joins()).toBe(1);
    h.ended.mockResolvedValue(true);
    await settle(1);
    expect(joins()).toBe(0);
  });

  it("a page opened after the end has Join at once, unless it was told that it is over", async () => {
    h.ended.mockReturnValue(new Promise(() => {}));
    const late = page(room(1));
    h.real = late;
    await at(65);
    expect(joins()).toBe(1);
    cleanup();
    h.real = { ...late, account: { ...late.account } };
    Object.assign(late.account.sessions[0], { closed: true });
    await at(65);
    expect(joins()).toBe(0);
  });

  it("an outside tutor's keeps its Join for the fifteen minutes too", async () => {
    const own = { start: START, minutes: 60, focus: [], state: "booked", outside: "Joan" };
    const none = page();
    none.account.sessions = [];
    h.real = { ...none, outside: [{ ...own, id: "o1", joinUrl: room(9) }] };
    await at(65);
    expect(joins()).toBe(1);
    expect(h.ended).not.toHaveBeenCalledWith("o1");
    await settle(11);
    expect(joins()).toBe(0);
  });

  it("the next one is reached beside it, as its own Join opens", async () => {
    h.ended.mockResolvedValue(false);
    const two = page(room(1));
    two.account.sessions.push({
      ...two.account.sessions[0],
      ...{ id: "second", start: START + 65 * MIN, joinUrl: room(2) },
    });
    h.real = two;
    await at(62);
    expect(joins()).toBe(2);
    const opened = vi.spyOn(window, "open").mockReturnValue(null);
    act(() => screen.getAllByRole("button", { name: "Join" }).forEach((b) => b.click()));
    expect(opened.mock.calls.map((c) => c[0])).toEqual([room(1), room(2)]);
    await settle(14);
    expect(joins()).toBe(1);
  });
});

it("looks every minute for a link that is not there", () => {
  h.real = page(undefined, "late link");
  const { rerender } = render(<Schedule onGo={() => {}} />);
  pass(6);
  const looks = h.read.mock.calls.length;
  expect(looks).toBeGreaterThanOrEqual(3);
  h.real = page("https://zoom.us/j/1", "late link");
  rerender(<Schedule onGo={() => {}} />);
  expect(screen.getByRole("button", { name: "Join" })).toBeEnabled();
});
