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
