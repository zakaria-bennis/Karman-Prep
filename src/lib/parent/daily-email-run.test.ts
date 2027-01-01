import { describe, expect, it, vi } from "vitest";
import {
  AT_ONCE,
  LIMIT_MS,
  runDailyParentEmails,
  type DailyEmailDeps,
  type DueFamily,
} from "./daily-email-run";
import {
  dailyEmailMode,
  dailyEmailTimeLabel,
  effectiveDailyEmailTime,
  isTimeZone,
  timeZoneLabel,
} from "./daily-email-schedule";

// 8 PM on Nov 12 in Chicago
const NOW = new Date("2026-11-13T02:00:00Z");
const ON = { DAILY_PARENT_EMAIL: "on" };
type D = DailyEmailDeps;
type Row = { family: DueFamily; status?: string; tries: number };

/** Families whose hour has come, in a log that notes them as public.parent_reports_due does. */
function evening(count: number, over: Partial<D> = {}) {
  const rows: Row[] = Array.from({ length: count }, (_, n) => ({
    tries: 0,
    family: {
      day: "2026-11-12",
      parentUserId: `parent-${n}`,
      parentEmail: `${n}@example.invalid`,
      parentFirstName: "Fixture",
      parentTimeZone: "America/Chicago",
      student: { id: `student-${n}`, clerkId: `clerk-${n}`, firstName: "Kid", name: "Kid One" },
    },
  }));
  const free = () => rows.filter((r) => !r.status || (r.status === "failed" && r.tries < 3));
  const deps = {
    takeDue: vi.fn<D["takeDue"]>(async (_, most) => {
      const waiting = free().length;
      const taken = free().slice(0, most);
      for (const r of taken) Object.assign(r, { status: "sending", tries: r.tries + 1 });
      return { waiting, families: taken.map((r) => r.family) };
    }),
    hasDailyReport: vi.fn<D["hasDailyReport"]>(async () => true),
    isStudyDay: vi.fn<D["isStudyDay"]>(async () => true),
    build: vi.fn<D["build"]>(async (l) => ({
      to: l.parentEmail ?? "",
      subject: "s",
      html: "h",
      headers: {},
      day: "2026-11-12",
    })),
    send: vi.fn<D["send"]>(async () => {}),
    mark: vi.fn<D["mark"]>(async (family, status) => {
      rows.find((r) => r.family.parentUserId === family.parentUserId)!.status = status;
    }),
    log: vi.fn<D["log"]>(),
  };
  return {
    deps: Object.assign(deps, over) as typeof deps,
    rows,
    sentTo: () => deps.send.mock.calls.map(([e]) => e.to),
  };
}

describe("daily email schedule", () => {
  it("defaults to 8 PM, keeps off as off, and labels times", () => {
    expect(effectiveDailyEmailTime(undefined)).toBe("20:00");
    expect(effectiveDailyEmailTime(null)).toBeNull();
    expect(effectiveDailyEmailTime("19:30")).toBe("19:30");
    expect(effectiveDailyEmailTime("03:15")).toBe("20:00");
    expect(dailyEmailTimeLabel("17:00")).toBe("5:00 PM");
    expect(dailyEmailTimeLabel("22:00")).toBe("10:00 PM");
  });

  it("names a zone the everyday way and refuses a made-up one", () => {
    expect(timeZoneLabel("America/Chicago")).toBe("Central Time");
    expect(timeZoneLabel("America/Los_Angeles")).toBe("Pacific Time");
    expect(isTimeZone("America/Denver")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
    expect(isTimeZone("")).toBe(false);
    expect(isTimeZone(null)).toBe(false);
  });

  it("only sends when DAILY_PARENT_EMAIL is exactly on", () => {
    expect(dailyEmailMode({})).toBe("dry-run");
    expect(dailyEmailMode({ DAILY_PARENT_EMAIL: "" })).toBe("dry-run");
    expect(dailyEmailMode({ DAILY_PARENT_EMAIL: "true" })).toBe("dry-run");
    expect(dailyEmailMode({ DAILY_PARENT_EMAIL: "ON" })).toBe("dry-run");
    expect(dailyEmailMode({ DAILY_PARENT_EMAIL: "on" })).toBe("send");
  });
});

describe("daily email run", () => {
  it("is a dry run by default: counts who waits, reads no report and takes nobody", async () => {
    const { deps } = evening(3);
    expect(await runDailyParentEmails(deps, NOW, {})).toEqual({
      mode: "dry-run",
      waiting: 3,
      sent: 0,
      skipped: 0,
      failed: 0,
    });
    expect(deps.takeDue).toHaveBeenCalledExactlyOnceWith(NOW, 0);
    expect(deps.build).not.toHaveBeenCalled();
    expect(deps.send).not.toHaveBeenCalled();
  });

  it("writes to each family once, a run after another, until nobody waits", async () => {
    const { deps, sentTo } = evening(230);
    let runs = 0;
    while ((await runDailyParentEmails(deps, NOW, ON)).waiting) runs++;
    expect(runs).toBe(3);
    expect(sentTo()).toHaveLength(230);
    expect(new Set(sentTo()).size).toBe(230);
  });

  it("is never more than a few at once", async () => {
    let open = 0;
    let most = 0;
    const { deps } = evening(30, {
      build: async () => {
        most = Math.max(most, ++open);
        await new Promise((done) => setTimeout(done, 1));
        open--;
        return { to: "a", subject: "s", html: "h", headers: {}, day: "2026-11-12" };
      },
    });
    await runDailyParentEmails(deps, NOW, ON);
    expect(most).toBe(AT_ONCE);
  });

  it("stops when its time is up and leaves the rest to the next run", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    try {
      const slow = async () => void vi.setSystemTime(Date.now() + LIMIT_MS / 20);
      const { deps, rows } = evening(200, { send: vi.fn(slow) });
      const { sent } = await runDailyParentEmails(deps, NOW, ON);
      expect(sent).toBeLessThan(40);
      // nobody was taken without being written to
      expect(rows.filter((r) => r.status === "sending")).toEqual([]);
      expect(rows.filter((r) => !r.status)).toHaveLength(200 - sent);
    } finally {
      vi.useRealTimers();
    }
  });

  it("passes over a plan without the report and a day off, and says so once", async () => {
    const { deps, rows } = evening(2, {
      hasDailyReport: async (l) => l.parentUserId !== "parent-0",
      isStudyDay: async () => false,
    });
    expect(await runDailyParentEmails(deps, NOW, ON)).toMatchObject({ sent: 0, skipped: 2 });
    expect(rows.map((r) => r.status)).toEqual(["skipped", "skipped"]);
    expect(deps.build).not.toHaveBeenCalled();
  });

  it("one that fails does not hold up the others, and is tried again under the same key", async () => {
    const { deps, rows } = evening(3);
    deps.send.mockRejectedValueOnce(new Error("busy"));
    expect(await runDailyParentEmails(deps, NOW, ON)).toMatchObject({ sent: 3, failed: 1 });
    expect(rows.map((r) => r.status)).toEqual(["sent", "sent", "sent"]);
    const keys = deps.send.mock.calls.map(([, key]) => key);
    expect(keys[0]).toBe("parent-daily/2026-11-12/parent-0/student-0");
    expect(keys.filter((k) => k === keys[0])).toHaveLength(2);
  });

  it("logs counts only, never an address", async () => {
    const { deps } = evening(2);
    await runDailyParentEmails(deps, NOW, ON);
    expect(deps.log).toHaveBeenCalled();
    expect(JSON.stringify(deps.log.mock.calls)).not.toContain("@example.invalid");
  });
});
