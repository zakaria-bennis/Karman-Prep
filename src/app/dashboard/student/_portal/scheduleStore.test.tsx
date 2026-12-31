// @vitest-environment jsdom
// The Schedule page's made-up account is drawn when the page renders, from that moment's day, never
// once when the store module loads (review of PR 474): a page left open, or opened after midnight,
// must not show sessions counted from the day the code was first loaded.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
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

describe("a real student's Schedule after a change", () => {
  const start = Date.parse("2027-02-10T18:00:00Z");
  const real = () => ({
    account: {
      pack: "private-10" as const,
      bought: 10,
      bonusMinutes: 0,
      latePass: true,
      moves: [],
      sessions: [],
    },
    tutor: { name: "Daniel Whitaker", clerkId: "t", eventTypeId: 7 },
    satDay: null,
  });
  const answers = (booking: () => Promise<unknown>) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/bookings/create" ? booking() : { ok: true, json: async () => ({ slots: [] }) }
      )
    );
  afterEach(() => vi.unstubAllGlobals());

  it("keeps a session just booked when the tab is left and opened again", async () => {
    answers(async () => ({ ok: true, json: async () => ({ booking: { id: "b1" } }) }));
    const { schedule, useSchedule } = await import("./scheduleStore");
    const mine = real();
    schedule.load(mine);
    expect(await schedule.book({ start })).toBe(true);
    schedule.load(mine);
    const { account } = renderHook(() => useSchedule()).result.current;
    expect(account?.sessions.map((s) => s.id)).toEqual(["b1"]);
    // a newer read of the server is the truth again
    schedule.load(real());
    expect(renderHook(() => useSchedule()).result.current.account?.sessions).toEqual([]);
  });

  it("never says nothing was booked when no answer came back", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers(async () => {
      throw new TypeError("Failed to fetch");
    });
    const { schedule, useSchedule } = await import("./scheduleStore");
    const { useSaid } = await import("./say");
    schedule.load(real());
    expect(await schedule.book({ start })).toBe(false);
    expect(renderHook(() => useSaid()).result.current?.text).toMatch(/couldn't confirm/);
    expect(renderHook(() => useSchedule()).result.current.unsure).toBe(1);
  });

  it("is read again once after a lost answer, by whoever shows the sessions next", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answers(async () => {
      throw new TypeError("Failed to fetch");
    });
    const { schedule, useReadAgain } = await import("./scheduleStore");
    schedule.load(real());
    await schedule.book({ start });
    // the tab was left before the answer was lost: opened after it, it reads again
    const read = vi.fn();
    const shown = renderHook(() => useReadAgain(read));
    await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
    // and one that stays open reads again each time
    await act(async () => void (await schedule.book({ start })));
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    shown.unmount();
    renderHook(() => useReadAgain(read));
    await new Promise((done) => setTimeout(done, 5));
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("puts one child's refused booking back on that child only", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let refuse: () => void = () => {};
    answers(
      () =>
        new Promise((done) => {
          refuse = () => done({ ok: false, status: 409, json: async () => ({ error: "Taken." }) });
        })
    );
    const { schedule, useSchedule } = await import("./scheduleStore");
    schedule.load(real(), "child-a");
    const going = schedule.book({ start });
    const other = { ...real(), account: { ...real().account, bought: 20 } };
    schedule.load(other, "child-b");
    refuse();
    await going;
    expect(renderHook(() => useSchedule()).result.current.account?.bought).toBe(20);
  });

  it("puts a session that has just ended among the past ones", async () => {
    const { split } = await import("./scheduleStore");
    const session = { id: "s", start, minutes: 60, focus: [], state: "booked" as const };
    const account = { ...real().account, sessions: [session] };
    const after = split(account, start + 61 * 60_000);
    expect([after.upcoming.length, after.past.map((s) => s.state)]).toEqual([0, ["done"]]);
    expect(split(account, start).upcoming).toHaveLength(1);
  });
});
