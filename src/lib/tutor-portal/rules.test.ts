import { CLASSES_MAY_MISS } from "@/lib/marketing/offer";
import { describe, expect, it } from "vitest";
import { buildBrief, noteDue, slipOf, statusLeft, trackFor, type BriefAnswer } from "./rules";

const NOW = Date.parse("2026-11-30T15:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const TODAY = "2026-11-30";
const base = {
  track: "private" as const,
  joinedAt: ago(30),
  lastActive: ago(1),
  late: [] as string[],
  absences: 0,
  awayUntil: null as string | null,
};
const slip = (more: Partial<Parameters<typeof slipOf>[0]> = {}) =>
  slipOf({ ...base, ...more }, NOW, TODAY);

describe("slipOf", () => {
  it("is on track when practicing and nothing is late", () => {
    expect(slip()).toEqual({ slip: null, slipFrom: null, away: null });
  });
  it("calls a student quiet after five days, or with no practice at all", () => {
    expect(slip({ lastActive: ago(4.9) }).slip).toBeNull();
    expect(slip({ lastActive: ago(5) })).toMatchObject({ slip: "quiet", slipFrom: TODAY });
    expect(slip({ lastActive: null }).slip).toBe("quiet");
  });
  it("gives a new student five days before calling them quiet", () => {
    expect(slip({ lastActive: null, joinedAt: ago(0) }).slip).toBeNull();
    expect(slip({ lastActive: null, joinedAt: ago(4) }).slip).toBeNull();
    expect(slip({ lastActive: null, joinedAt: ago(6) }).slip).toBe("quiet");
    expect(slip({ lastActive: null, joinedAt: null }).slip).toBeNull();
    // with an account of old, and just joined this tutor
    expect(slip({ lastActive: ago(20), joinedAt: ago(0) }).slip).toBeNull();
    expect(slip({ lastActive: ago(20), joinedAt: ago(5) })).toMatchObject({
      ...{ slip: "quiet", slipFrom: TODAY },
    });
  });
  it("needs two late homeworks, and says when the second became late", () => {
    expect(slip({ late: ["2026-11-20"] }).slip).toBeNull();
    expect(slip({ late: ["2026-11-27", "2026-11-20", "2026-11-29"] })).toMatchObject({
      slip: "homework",
      slipFrom: "2026-11-28",
    });
  });
  it("puts missed classes first, and only for a cohort student", () => {
    const missed = { lastActive: null, absences: CLASSES_MAY_MISS };
    expect(slip({ ...missed, track: "cohort" }).slip).toBe("classes");
    expect(slip(missed).slip).toBe("quiet");
  });
  it("never marks a student who is away, and counts the quiet days from the day they are back", () => {
    const gone = { lastActive: ago(20), late: ["2026-11-20", "2026-11-21"], absences: 9 };
    expect(slip({ ...gone, track: "cohort", awayUntil: "2026-12-04" })).toEqual({
      slip: null,
      slipFrom: null,
      away: "2026-12-04",
    });
    expect(slip({ lastActive: ago(20), awayUntil: "2026-11-28" })).toEqual({
      slip: null,
      slipFrom: null,
      away: null,
    });
    expect(slip({ lastActive: ago(20), awayUntil: "2026-11-24" }).slip).toBe("quiet");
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
      { skill: "Circles", why: "Planned last time" },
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

describe("statusLeft", () => {
  const s = (days: number, more = {}) => ({
    kind: "own" as const,
    status: "scheduled",
    noteSent: false,
    end: new Date(NOW - days * 86_400_000).toISOString(),
    ...more,
  });
  it("asks for an own session's status for as long as it can be written: two weeks", () => {
    expect(statusLeft(s(13.9), NOW)).not.toBeNull();
    expect(statusLeft(s(14.1), NOW)).toBeNull();
  });
  it("asks for a Private session's for as long as Pay lists it", () => {
    expect(statusLeft(s(97.9, { kind: "private" }), NOW)).not.toBeNull();
    expect(statusLeft(s(98.1, { kind: "private" }), NOW)).toBeNull();
  });
  it("asks for none of a class, a missed session, one sent or one still ahead", () => {
    for (const more of [{ kind: "class" as const }, { status: "no_show" }, { noteSent: true }])
      expect(statusLeft(s(1, more), NOW)).toBeNull();
    expect(statusLeft(s(-1), NOW)).toBeNull();
  });
});
