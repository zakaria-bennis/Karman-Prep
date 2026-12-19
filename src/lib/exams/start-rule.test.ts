import { describe, expect, it } from "vitest";
import {
  EXAMS_PER_WEEK,
  dayTime,
  dayWord,
  hasSessions,
  holdWords,
  sessionHold,
  startCheck,
  weekCount,
} from "./start-rule";

// When a full-length exam may be started (founder, 2026-12-19): any day, three in any 7 days, and
// for Cohort and Private never on the day of a class or session.
const NOW = new Date("2026-12-16T20:00:00Z"); // Wednesday, 2 pm Central
const ago = (days: number, hours = 0) =>
  new Date(NOW.getTime() - (days * 24 + hours) * 3_600_000).toISOString();

describe("three exams in any 7 days", () => {
  it("is three", () => {
    expect(EXAMS_PER_WEEK).toBe(3);
  });

  it("counts every start in the last 7 days and says how many are left", () => {
    expect(weekCount([], NOW)).toMatchObject({ used: 0, left: 3, nextAt: null });
    expect(weekCount([ago(1)], NOW)).toMatchObject({ used: 1, left: 2, nextAt: null });
    expect(weekCount([ago(1), ago(3)], NOW)).toMatchObject({ used: 2, left: 1, nextAt: null });
  });

  it("holds the fourth until the oldest of the three is 7 days old, to the minute", () => {
    const week = weekCount([ago(6, 23), ago(3), ago(1)], NOW);
    expect(week).toMatchObject({ used: 3, left: 0 });
    // the oldest was started 6 days 23 hours ago: one hour to go
    expect(week.nextAt?.toISOString()).toBe(new Date(NOW.getTime() + 3_600_000).toISOString());
  });

  it("forgets a start exactly 7 days old", () => {
    expect(weekCount([ago(7), ago(3), ago(1)], NOW)).toMatchObject({ used: 2, left: 1 });
    expect(weekCount([ago(7, -0.01), ago(3), ago(1)], NOW)).toMatchObject({ used: 3, left: 0 });
  });

  it("needs no time zone: the same instants give the same answer anywhere", () => {
    const starts = [ago(6), ago(2), ago(0, 5)];
    expect(weekCount(starts, NOW).nextAt?.toISOString()).toBe(
      new Date(Date.parse(starts[0]) + 7 * 24 * 3_600_000).toISOString()
    );
  });

  it("with more than three in the week (the test switch), waits for enough to leave", () => {
    const week = weekCount([ago(6), ago(5), ago(2), ago(1)], NOW);
    expect(week).toMatchObject({ used: 4, left: 0 });
    // two must leave before one more fits: the second oldest, started 5 days ago
    expect(week.nextAt?.toISOString()).toBe(
      new Date(NOW.getTime() + 2 * 24 * 3_600_000).toISOString()
    );
  });

  it("ignores a start that is not a time, or is ahead of now", () => {
    expect(weekCount(["nonsense", new Date(NOW.getTime() + 60_000)], NOW).used).toBe(0);
  });
});

describe("not on the day of a class or session", () => {
  const CHICAGO = "America/Chicago";

  it("is the rule of the plans with classes or sessions only", () => {
    expect(["cohort", "private-10", "private-20"].map((p) => hasSessions(p as never))).toEqual([
      true,
      true,
      true,
    ]);
    expect(["free", "practice", "pro", "school"].map((p) => hasSessions(p as never))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it("holds the exam on a class day, whether the class is ahead or already over", () => {
    const tonight = { at: "2026-12-17T01:00:00Z", kind: "class" as const }; // Wed 7 pm Central
    const thisMorning = { at: "2026-12-16T15:00:00Z", kind: "session" as const };
    expect(sessionHold([tonight], NOW, CHICAGO)).toEqual({ kind: "class", opensOn: "2026-12-17" });
    expect(sessionHold([thisMorning], NOW, CHICAGO)).toEqual({
      kind: "session",
      opensOn: "2026-12-17",
    });
  });

  it("is open on a day with none", () => {
    const tomorrow = { at: "2026-12-18T01:00:00Z", kind: "class" as const }; // Thu 7 pm Central
    expect(sessionHold([tomorrow], NOW, CHICAGO)).toBeNull();
    expect(sessionHold([], NOW, CHICAGO)).toBeNull();
  });

  it("uses the student's own calendar day", () => {
    // Thursday 01:00 UTC is Wednesday evening in Chicago and Thursday morning in Tokyo
    const s = { at: "2026-12-17T01:00:00Z", kind: "class" as const };
    expect(sessionHold([s], NOW, CHICAGO)).not.toBeNull();
    // in Tokyo it is already Thursday at NOW (5 am), and the class is on Thursday too
    expect(sessionHold([s], NOW, "Asia/Tokyo")).toEqual({ kind: "class", opensOn: "2026-12-18" });
    // in London NOW is Wednesday 8 pm and the class is Thursday 1 am: a free day
    expect(sessionHold([s], NOW, "Europe/London")).toBeNull();
  });

  it("opens on the first day without one", () => {
    const days = ["2026-12-17T01:00:00Z", "2026-12-18T01:00:00Z", "2026-12-19T01:00:00Z"].map(
      (at) => ({ at, kind: "session" as const })
    );
    expect(sessionHold(days, NOW, CHICAGO)?.opensOn).toBe("2026-12-19");
  });

  it("falls back to Central for a zone it does not know", () => {
    const s = { at: "2026-12-17T01:00:00Z", kind: "class" as const };
    expect(sessionHold([s], NOW, "Mars/Olympus")).toEqual({ kind: "class", opensOn: "2026-12-17" });
  });
});

describe("whether an exam starts", () => {
  const free = weekCount([], NOW);
  const full = weekCount([ago(6), ago(3), ago(1)], NOW);
  const classToday = { kind: "class" as const, opensOn: "2026-12-17" };

  it("starts when the week has room and no class is today", () => {
    expect(startCheck({ placement: false, testSwitch: false, week: free, session: null })).toEqual({
      opensWith: "open",
      hold: null,
    });
  });

  it("is held by the week's count, then by a class today", () => {
    expect(
      startCheck({ placement: false, testSwitch: false, week: full, session: classToday }).hold
    ).toMatchObject({ why: "week" });
    expect(
      startCheck({ placement: false, testSwitch: false, week: free, session: classToday }).hold
    ).toEqual({ why: "session", ...classToday });
  });

  it("never holds the placement exam", () => {
    expect(
      startCheck({ placement: true, testSwitch: false, week: full, session: classToday })
    ).toEqual({ opensWith: "open", hold: null });
  });

  it("lets the test switch past both, and says so", () => {
    expect(
      startCheck({ placement: false, testSwitch: true, week: full, session: classToday })
    ).toEqual({ opensWith: "test-switch", hold: null });
    // with nothing to lift, it is an ordinary start
    expect(
      startCheck({ placement: false, testSwitch: true, week: free, session: null }).opensWith
    ).toBe("open");
  });
});

describe("the words", () => {
  it("say the day and time in the student's zone", () => {
    expect(dayTime("2026-12-17T22:10:00Z", "America/Chicago")).toBe("Thursday, 4:10 pm");
    expect(dayTime("2026-12-17T22:10:00Z", "America/New_York")).toBe("Thursday, 5:10 pm");
  });

  it("say tomorrow, or the day's name", () => {
    expect(dayWord("2026-12-17", "2026-12-16")).toBe("tomorrow");
    expect(dayWord("2026-12-19", "2026-12-16")).toBe("on Saturday");
  });

  it("tell a student why and until when", () => {
    expect(
      holdWords({ why: "week", opensAt: new Date("2026-12-17T22:10:00Z") }, NOW, "America/Chicago")
    ).toBe(
      "You have started 3 full-length exams in the last 7 days. Your next one opens Thursday, 4:10 pm."
    );
    expect(
      holdWords({ why: "session", kind: "class", opensOn: "2026-12-17" }, NOW, "America/Chicago")
    ).toBe("You have a class today. Full-length exams open again tomorrow.");
  });
});
