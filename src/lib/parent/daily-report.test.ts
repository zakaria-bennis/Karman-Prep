import { describe, expect, it } from "vitest";
import { skill72 } from "@/lib/skills/ids72";
import { BRIDGE } from "@/lib/portal/skill-bridge";
import {
  buildDailyReport,
  hasDailyReport,
  isDayKey,
  resolveReportDay,
  shiftDay,
  skillName,
  type DailyReportRows,
  type ReportAnswerRow,
} from "./daily-report-build";

const ZONE = "America/Chicago";
// 2026-11-12 18:00 UTC is noon in Chicago.
const NOW = new Date("2026-11-12T18:00:00Z");
const SKILL = "ma-skill-area-and-volume";
const SUB = "ma-skill-area-and-volume--area";

function answer(
  at: string,
  correct: boolean,
  over: Partial<ReportAnswerRow> = {}
): ReportAnswerRow {
  return { skillId: SKILL, subSkillId: SUB, correct, at, seconds: 60, ...over };
}

function rows(over: Partial<DailyReportRows> = {}): DailyReportRows {
  return { answers: [], homework: [], notes: [], ...over };
}

const build = (r: DailyReportRows, day = "2026-11-12") =>
  buildDailyReport(r, { day, timeZone: ZONE, now: NOW });

describe("daily report builder", () => {
  it("counts only the day's answers, in the zone it is given", () => {
    const report = build(
      rows({
        answers: [
          answer("2026-11-12T15:00:00Z", true),
          answer("2026-11-12T15:01:00Z", false),
          answer("2026-11-12T15:02:00Z", true, { seconds: 90 }),
          // 11:30 PM on Nov 11 in Chicago, though Nov 12 in UTC: not today.
          answer("2026-11-12T05:30:00Z", true),
          // 1 AM on Nov 13 in Chicago.
          answer("2026-11-13T07:00:00Z", true),
        ],
      })
    );
    expect(report).toMatchObject({ answered: 3, correct: 2, accuracy: 67, minutes: 4 });
    expect(report.isToday).toBe(true);
    expect(report.skills).toEqual([{ label: expect.any(String), answered: 3, correct: 2 }]);
  });

  it("calls a skill what the rest of the portal calls it", () => {
    expect(skillName("m-circles", "m-circles")).toBe("Circles and radians");
    // every sub-skill one skill alone reads goes by that skill's name
    const [id, subs] = Object.entries(BRIDGE).find(
      ([, list]) =>
        list.length > 0 &&
        Object.values(BRIDGE).filter((other) => other.includes(list[0])).length === 1
    )!;
    expect(skillName(subs[0], subs[0].split("--")[0])).toBe(skill72(id)?.name);
    expect(skillName("nothing", "nothing")).toBe("A skill");
  });

  it("lists what a tutor set that was finished today though due on another day", () => {
    const report = build(
      rows({
        homework: [
          { title: "Ahead", dueOn: "2026-11-13", completedAt: "2026-11-12T20:00:00Z" },
          { title: "Due today", dueOn: "2026-11-12", completedAt: "2026-11-12T20:00:00Z" },
          { title: "Open", dueOn: "2026-11-13", completedAt: null },
          { title: "Done later", dueOn: "2026-11-11", completedAt: "2026-11-14T15:00:00Z" },
        ],
      })
    );
    expect(report.early).toEqual([{ title: "Ahead", dueOn: "2026-11-13" }]);
  });

  it("takes the note the tutor wrote for the family that day", () => {
    const report = build(
      rows({
        notes: [
          { body: "Old note", from: "Zak", at: "2026-11-10T15:00:00Z" },
          { body: " Strong work on transitions. ", from: "Zak", at: "2026-11-12T16:00:00Z" },
        ],
      })
    );
    expect(report.tutorNote).toMatchObject({ body: "Strong work on transitions.", from: "Zak" });
    expect(build(rows(), "2026-11-11").tutorNote).toBeNull();
  });

  it("has no share right on a day with no answers", () => {
    expect(build(rows())).toMatchObject({ answered: 0, accuracy: null, skills: [] });
  });
});

describe("report day", () => {
  it("defaults to today in the parent's zone, Central when unknown", () => {
    expect(resolveReportDay(undefined, null, NOW)).toMatchObject({
      day: "2026-11-12",
      timeZone: ZONE,
    });
    // 2 AM UTC on Nov 13 is still Nov 12 in Chicago, but Nov 13 in Tokyo.
    const late = new Date("2026-11-13T02:00:00Z");
    expect(resolveReportDay(undefined, "Not/AZone", late).day).toBe("2026-11-12");
    expect(resolveReportDay(undefined, "Asia/Tokyo", late).day).toBe("2026-11-13");
  });

  it("accepts a past day and refuses a future or malformed one", () => {
    expect(resolveReportDay("2026-11-03", ZONE, NOW).day).toBe("2026-11-03");
    expect(resolveReportDay("2026-11-20", ZONE, NOW).day).toBe("2026-11-12");
    expect(resolveReportDay("2026-02-30", ZONE, NOW).day).toBe("2026-11-12");
    expect(isDayKey("12-11-2026")).toBe(false);
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("daily report plan gate", () => {
  it("opens for Cohort, Private and Pro plan ids", () => {
    for (const id of ["pro", "cohort", "private-10", "private-20"])
      expect(hasDailyReport(["practice", id])).toBe(true);
  });

  it("stays closed for Free, Practice, School and tutor-affiliate seats", () => {
    expect(hasDailyReport(["free"])).toBe(false);
    expect(hasDailyReport(["practice", "school", "tutor-affiliate"])).toBe(false);
    // Pro from an outside tutor's code
    expect(hasDailyReport(["practice"], null, true)).toBe(true);
  });

  it("counts an older active subscription tier, but not a cancelled one", () => {
    expect(hasDailyReport(["free"], { tier: "elite", status: "active" })).toBe(true);
    expect(hasDailyReport([], { tier: "group", status: "trialing" })).toBe(true);
    expect(hasDailyReport(["free"], { tier: "pro", status: "canceled" })).toBe(false);
    expect(hasDailyReport(["free"], { tier: "practice", status: "active" })).toBe(false);
  });
});
