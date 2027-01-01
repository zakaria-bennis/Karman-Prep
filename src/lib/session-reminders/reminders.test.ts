// The email the day before a session: who gets it, when, once each, and only when switched on. Invented
// people.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawMail } from "@/lib/mail/mail";
import {
  LIMIT_MS,
  MOST,
  reminderMail,
  reminderSubject,
  remindersDue,
  remindersOn,
  runReminders,
  type Coming,
  type Reader,
  type Reminder,
  type ReminderDeps,
} from "./reminders";

const ON = { SESSION_REMINDERS: "on" };
/** 4:10 pm on Tuesday in Los Angeles; 6:10 pm in Chicago; 7:10 pm in New York. */
const NOW = new Date("2027-01-13T00:10:00Z");
const session: Coming = {
  item: "booking:1",
  what: "1:1 session with Sam",
  // Wednesday, 4 pm in Los Angeles
  startsAt: "2027-01-14T00:00:00+00:00",
};
const maya = (over: Partial<Reader> = {}): Reader => ({
  userId: "maya",
  email: "maya@example.invalid",
  timeZone: "America/Los_Angeles",
  child: null,
  coming: session,
  ...over,
});
const parent = maya({
  userId: "parent",
  email: "parent@example.invalid",
  child: { id: "maya", firstName: "Maya" },
});

describe("who hears of a session, and when", () => {
  it("the afternoon before, where the reader is", () => {
    expect(remindersDue([maya()], NOW)).toHaveLength(1);
    const at = (iso: string) => remindersDue([maya()], new Date(iso)).length;
    // 3:59 pm and 8 pm the day before; the day itself
    expect([at("2027-01-12T23:59:00Z"), at("2027-01-13T04:00:00Z")]).toEqual([0, 0]);
    expect(at("2027-01-13T16:00:00Z")).toBe(0);
  });

  it("tomorrow is tomorrow on their own calendar", () => {
    // 11:30 pm Wednesday in Los Angeles is already Thursday in New York
    const late = { ...session, startsAt: "2027-01-14T07:30:00Z" };
    expect(remindersDue([maya({ coming: late })], NOW)).toHaveLength(1);
    expect(remindersDue([maya({ coming: late, timeZone: "America/New_York" })], NOW)).toEqual([]);
    // with no zone known, Central
    expect(remindersDue([maya({ timeZone: null })], NOW)).toHaveLength(1);
  });

  it("a saved zone that is only a machine's picks the day by the clock the email says", () => {
    // 7 pm on Wednesday in Chicago, already Thursday in UTC
    const evening = { ...session, startsAt: "2027-01-14T01:00:00Z" };
    const at = (iso: string) =>
      remindersDue([maya({ coming: evening, timeZone: "UTC" })], new Date(iso)).length;
    // 11:10 am that Wednesday, then 4:10 pm the day before
    expect([at("2027-01-13T17:10:00Z"), at("2027-01-12T22:10:00Z")]).toEqual([0, 1]);
  });

  it("one email for all of tomorrow, and a parent's own", () => {
    const early = { item: "event:2", what: "Hard math", startsAt: "2027-01-13T20:00:00Z" };
    const due = remindersDue([maya(), parent, maya({ coming: early })], NOW);
    expect(due.map((r) => [r.userId, r.coming.map((c) => c.item)])).toEqual([
      ["maya", ["event:2", "booking:1"]],
      ["parent", ["booking:1"]],
    ]);
    expect(remindersDue([maya({ email: null })], NOW)).toEqual([]);
  });
});

describe("what it says", () => {
  const [mine] = remindersDue([maya()], NOW);
  const links = { open: "https://x.test/d", stop: "https://x.test/s?a=1&b=2" };

  it("the session and its time where they are", () => {
    expect(reminderSubject(mine)).toBe("Tomorrow at 4:00 PM: 1:1 session with Sam");
    const html = drawMail(reminderMail(mine, links.open), links).html;
    expect(html).toContain("Wednesday, January 13");
    expect(html).toContain("4:00 PM");
    expect(html).toContain('href="https://x.test/s?a=1&amp;b=2"');
  });

  it("whose it is, to a parent; how many, when there are more", () => {
    const [theirs] = remindersDue([parent], NOW);
    expect(reminderSubject(theirs)).toBe("Maya, tomorrow at 4:00 PM: 1:1 session with Sam");
    const two = { ...mine, coming: [session, session] };
    expect(reminderSubject(two)).toBe("Tomorrow: 2 sessions, first at 4:00 PM");
  });

  it("a name or a title cannot break the page", () => {
    const odd = {
      ...mine,
      child: { id: "x", firstName: "<b>" },
      coming: [{ ...session, what: "<i>" }],
    };
    expect(drawMail(reminderMail(odd, links.open), links).html).not.toMatch(/<b>|<i>/);
  });
});

describe("a run", () => {
  const made = (over: Partial<ReminderDeps> = {}) => ({
    coming: vi.fn(async () => [maya(), parent]),
    claim: vi.fn(async (r: Reminder) => r.coming),
    send: vi.fn(async () => {}),
    markSent: vi.fn(async (_: Reminder) => {}),
    release: vi.fn(async (_: Reminder) => {}),
    log: vi.fn(),
    ...over,
  });

  it("reads nothing at all until it is switched on", async () => {
    expect(["true", "ON", "1", ""].some((v) => remindersOn({ SESSION_REMINDERS: v }))).toBe(false);
    const d = made();
    expect(await runReminders(d, NOW, {})).toEqual({ on: false, sent: 0, failed: 0, left: 0 });
    expect(d.coming).not.toHaveBeenCalled();
  });

  it("sends only what it could claim, so nobody hears of a session twice", async () => {
    const d = made({ claim: vi.fn(async (r) => (r.userId === "maya" ? [] : r.coming)) });
    expect(await runReminders(d, NOW, ON)).toMatchObject({ sent: 1, failed: 0 });
    expect(d.send).toHaveBeenCalledTimes(1);
    expect(d.send).toHaveBeenCalledWith(expect.objectContaining({ userId: "parent" }));
  });

  it("carries on past one that failed, and nothing about anyone goes in the log", async () => {
    const send = vi.fn(async () => {}).mockRejectedValueOnce(new Error("down"));
    const logged: unknown[] = [];
    const d = made({
      send,
      log: (...line) => void logged.push(line),
    });
    expect(await runReminders(d, NOW, ON)).toMatchObject({ sent: 1, failed: 1 });
    // the refused one is given back, for the next hour; the other is kept as sent
    expect(vi.mocked(d.release).mock.calls.map(([r]) => r.userId)).toEqual(["maya"]);
    expect(vi.mocked(d.markSent).mock.calls.map(([r]) => r.userId)).toEqual(["parent"]);
    expect(logged).toHaveLength(2);
    expect(JSON.stringify(logged)).not.toMatch(/maya|Sam/i);
  });

  it("never gives back one that went out, even when it cannot be marked sent", async () => {
    const d = made({ markSent: vi.fn(async () => Promise.reject(new Error("down"))) });
    expect(await runReminders(d, NOW, ON)).toMatchObject({ sent: 2, failed: 0 });
    expect(d.release).not.toHaveBeenCalled();
  });

  describe("on a busy evening", () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());
    const crowd = (n: number, over: Partial<Reader> = {}) =>
      Array.from({ length: n }, (_, i) => maya({ userId: `s${i}`, ...over }));
    const hourly = async (d: ReminderDeps) => {
      const run = runReminders(d, NOW, ON);
      await vi.advanceTimersByTimeAsync(LIMIT_MS + 60_000);
      return run;
    };

    it("everyone gets theirs in the hour, once each, not only the first 150", async () => {
      const d = made({ coming: vi.fn(async () => crowd(1000)) });
      expect(await hourly(d)).toMatchObject({ sent: 1000, left: 0 });
      const to = vi.mocked(d.send).mock.calls.map(([r]) => (r as Reminder).userId);
      expect(new Set(to).size).toBe(1000);
    });

    it("no more than five begin in a second, so the email provider takes them all", async () => {
      const at: number[] = [];
      const d = made({
        coming: vi.fn(async () => crowd(40)),
        send: vi.fn(async () => void at.push(Date.now())),
      });
      await hourly(d);
      const most = Math.max(...at.map((t) => at.filter((x) => x >= t && x < t + 1000).length));
      expect([at.length, most]).toEqual([40, 5]);
    });

    it("stops in time when each one is slow, and says how many were left for the next hour", async () => {
      const d = made({
        coming: vi.fn(async () => crowd(2000)),
        send: vi.fn(() => new Promise<void>((go) => setTimeout(go, 10_000))),
      });
      const got = await hourly(d);
      expect(got.sent).toBe((LIMIT_MS / 10_000) * 5);
      expect(got.left).toBe(2000 - got.sent);
      expect(d.log).toHaveBeenLastCalledWith("[session-reminders] run", got);
    });

    it("stays under the calls one job may make", async () => {
      const d = made({ coming: vi.fn(async () => crowd(MOST + 100)) });
      expect(await hourly(d)).toMatchObject({ sent: MOST, left: 100 });
    });

    it("whose evening ends first goes first", async () => {
      // 7:10 pm in New York, where the next hour is too late
      const east = crowd(3, { timeZone: "America/New_York" }).map((r) => ({
        ...r,
        userId: `east-${r.userId}`,
        coming: { ...session, startsAt: "2027-01-13T20:00:00Z" },
      }));
      const d = made({ coming: vi.fn(async () => [...crowd(3), ...east]) });
      await hourly(d);
      const to = vi.mocked(d.send).mock.calls.map(([r]) => (r as Reminder).userId);
      expect(to.slice(0, 3).every((id) => id.startsWith("east"))).toBe(true);
    });
  });
});
