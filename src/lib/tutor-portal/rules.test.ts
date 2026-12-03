import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import { describe, expect, it } from "vitest";
import { buildBrief, noteDue, slipOf, trackFor, type BriefAnswer } from "./rules";

const NOW = Date.parse("2026-11-30T15:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const base = {
  track: "private" as const,
  joinedAt: ago(30),
  homeworkDone: 0,
  homeworkDue: 0,
  absences: 0,
};

describe("slipOf", () => {
  it("is on track when practicing and nothing is owed", () => {
    expect(slipOf({ ...base, lastActive: ago(1) }, NOW)).toBeNull();
  });
  it("calls a student quiet after five days, or with no practice at all", () => {
    expect(slipOf({ ...base, lastActive: ago(6) }, NOW)).toBe("quiet");
    expect(slipOf({ ...base, lastActive: null }, NOW)).toBe("quiet");
  });
  it("gives a new student five days before calling them quiet", () => {
    expect(slipOf({ ...base, lastActive: null, joinedAt: ago(0) }, NOW)).toBeNull();
    expect(slipOf({ ...base, lastActive: null, joinedAt: ago(4) }, NOW)).toBeNull();
    expect(slipOf({ ...base, lastActive: null, joinedAt: ago(6) }, NOW)).toBe("quiet");
    expect(slipOf({ ...base, lastActive: null, joinedAt: null }, NOW)).toBeNull();
  });
  it("counts homework only once two pieces are due, against the guarantee's share", () => {
    expect(slipOf({ ...base, lastActive: ago(1), homeworkDue: 1 }, NOW)).toBeNull();
    expect(slipOf({ ...base, lastActive: ago(1), homeworkDue: 4, homeworkDone: 2 }, NOW)).toBe(
      "homework"
    );
    expect(
      slipOf({ ...base, lastActive: ago(1), homeworkDue: 10, homeworkDone: 9 }, NOW)
    ).toBeNull();
  });
  it("puts missed classes first, and only for a cohort student", () => {
    const missed = { ...base, lastActive: null, absences: CLASSES_MAY_MISS };
    expect(slipOf({ ...missed, track: "cohort" }, NOW)).toBe("classes");
    expect(slipOf(missed, NOW)).toBe("quiet");
  });
});

const a = (
  id: string,
  day: number,
  skill: string,
  right: boolean,
  flagged = false
): BriefAnswer => ({
  id,
  day,
  skill,
  right,
  flagged,
  seconds: 60,
});

describe("buildBrief", () => {
  const answers = [
    a("old", 1, "Boundaries", false),
    a("1", 10, "Boundaries", false),
    a("2", 11, "Boundaries", false),
    a("3", 11, "Boundaries", true),
    a("4", 12, "Linear equations", false, true),
    a("5", 12, "Circles", true),
  ];
  const brief = buildBrief({
    answers,
    today: 13,
    since: 9,
    promised: "Circles and transitions",
    reinforce: [{ name: "Ratios", points: 30 }],
    weakest: [{ skill: "Inferences", reason: "Dropped", recent: 40 }],
  });
  it("counts only what came after the last session", () => {
    expect(brief.answered).toBe(5);
    expect(brief.right).toBe(2);
    expect(brief.days).toBe(3);
  });
  it("queues flagged misses first, then the most-missed skill", () => {
    expect(brief.queue).toEqual(["4", "2", "1"]);
  });
  it("plans what was promised, then the most missed, then the exam, three at most", () => {
    expect(brief.focus).toEqual([
      { skill: "Circles", why: "Promised last time" },
      { skill: "Boundaries", why: "Missed 2 of 3" },
      { skill: "Ratios", why: "Cost 30 points on the exam" },
    ]);
  });
  it("falls back to the last two weeks with no session yet", () => {
    expect(
      buildBrief({ answers, today: 20, since: null, promised: null, reinforce: [], weakest: [] })
        .answered
    ).toBe(5);
  });
});

describe("noteDue", () => {
  it("is nothing before the session ends or once sent", () => {
    expect(noteDue(ago(-1), false, NOW)).toBeNull();
    expect(noteDue(ago(1), true, NOW)).toBeNull();
  });
  it("counts down the 24 hours, then goes negative", () => {
    expect(noteDue(new Date(NOW - 3_600_000).toISOString(), false, NOW)).toBe(23 * 3_600_000);
    expect(noteDue(ago(2), false, NOW)! < 0).toBe(true);
  });
});

describe("trackFor", () => {
  it("keeps a Private student Private when they are also in a class", () => {
    expect(trackFor("staff", true, "cohort-1")).toBe("private");
  });
  it("puts a class member with no Private sessions in Cohort, and an affiliate's students on code", () => {
    expect(trackFor("staff", false, "cohort-1")).toBe("cohort");
    expect(trackFor("staff", false, null)).toBe("private");
    expect(trackFor("affiliate", true, "cohort-1")).toBe("code");
  });
});
