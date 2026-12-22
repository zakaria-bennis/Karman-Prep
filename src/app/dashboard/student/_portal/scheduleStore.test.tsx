// @vitest-environment jsdom
// The Schedule page's made-up account is drawn when the page renders, from that moment's day, never
// once when the store module loads (review of PR 474): a page left open, or opened after midnight,
// must not show sessions counted from the day the code was first loaded.
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { dayStart } from "@/lib/dates/calendar-days";

afterEach(() => {
  vi.useRealTimers();
  vi.resetModules();
});

describe("the Schedule store", () => {
  it("builds no account when it loads", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-03-12T15:00:00Z"));
    const { useSchedule } = await import("./scheduleStore");
    const { result } = renderHook(() => useSchedule());
    expect(result.current.account).toBeNull();
    // a day later, still nothing built from the day it loaded
    vi.setSystemTime(new Date("2027-03-13T15:00:00Z"));
    expect(renderHook(() => useSchedule()).result.current.account).toBeNull();
  });

  it("counts the drawn account's sessions from the render's day", async () => {
    const { standIn } = await import("./scheduleData");
    const first = (day: string) => {
      const today = dayStart(day);
      const booked = standIn("private-20", today.getTime(), {}, today).sessions.filter(
        (x) => x.state === "booked"
      );
      return new Date(Math.min(...booked.map((x) => x.start)));
    };
    const friday = first("2027-03-12");
    const saturday = first("2027-03-13");
    // the same made-up session, one calendar day later when the page renders a day later
    expect(saturday.getDate() - friday.getDate()).toBe(1);
    expect(saturday.getHours()).toBe(friday.getHours());
  });
});

// The founder hears when a student comes to book and their tutor has no booking calendar, and only
// then: loading a student's data sends nothing (2026-12-21)
describe("a booking screen with no calendar behind it", () => {
  const real = (eventTypeId: number | null) => ({
    account: {
      pack: "private-10" as const,
      bought: 0,
      bonusMinutes: 0,
      latePass: true,
      moves: [],
      sessions: [],
    },
    tutor: { name: "Daniel Whitaker", clerkId: "t", eventTypeId },
    satDay: null,
  });
  afterEach(() => vi.unstubAllGlobals());

  it("tells Karman once a visit, and again only if that failed", async () => {
    const fetch = vi.fn(async () => ({ ok: false }));
    vi.stubGlobal("fetch", fetch);
    const { schedule, sayBlocked } = await import("./scheduleStore");
    schedule.load(real(null));
    expect(fetch).not.toHaveBeenCalled();
    sayBlocked();
    sayBlocked();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/bookings/setup-needed", { method: "POST" });
    await vi.waitFor(() => {
      sayBlocked();
      expect(fetch).toHaveBeenCalledTimes(2);
    });
  });

  it("says nothing on the design page, or when the tutor is set up", async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ slots: [] }) }));
    vi.stubGlobal("fetch", fetch);
    const { schedule, sayBlocked } = await import("./scheduleStore");
    sayBlocked();
    schedule.load(real(7));
    sayBlocked();
    expect(fetch).not.toHaveBeenCalledWith("/api/bookings/setup-needed", expect.anything());
  });
});
