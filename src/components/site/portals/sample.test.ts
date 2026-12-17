import { describe, expect, it } from "vitest";
import { studyModel, studyRead } from "@/app/dashboard/parent/_portal/studyLine";
import { SLIP_WORDS } from "@/lib/tutor-portal/rules";
import { TUTOR_QUIET, toneOf } from "./Roster";
import { WALL, parentStudent, practice, rosterOf, skillsOn } from "./sample";

// The website's portal pictures are drawn from made-up students, but every figure on them must be one
// the real portals could show (founder, 2026-12-17): these hold the sums to that.
describe("the parent's sample student", () => {
  const s = parentStudent();
  const log = s.log!;

  it("is the same every time, with today under way", () => {
    expect(parentStudent()).toEqual(s);
    const today = log[s.days];
    expect(today.byNow).toBe(today.minutes);
    expect(log.some((l) => l.minutes === 0)).toBe(true);
  });

  it("answers no more than it asked, and its skill rows add up to the day", () => {
    for (const l of log) {
      expect(l.correct).toBeLessThanOrEqual(l.questions);
      const rows = skillsOn(l);
      expect(rows.length).toBeLessThanOrEqual(3);
      expect(rows.reduce((n, r) => n + r.of, 0)).toBe(l.questions);
      expect(rows.reduce((n, r) => n + r.right, 0)).toBe(l.correct);
      for (const r of rows) expect(r.right).toBeLessThanOrEqual(r.of);
      if (!l.questions) expect(rows).toEqual([]);
    }
  });

  it("reads as the portal reads it, a little ahead of last week", () => {
    const m = studyModel(s, null);
    const r = studyRead(s, m, null);
    expect(r.title).toBe("Practice time");
    expect(r.way).toBe("up");
    expect(r.ticker).toMatch(/^\+\d+(h \d+)?m vs this time last week$/);
  });
});

describe("the sample rosters", () => {
  const school = rosterOf(WALL, ["Period 2", "Period 4", "Period 6"], 3);
  const tutor = rosterOf(WALL, ["Class", "Private", "Class"], 7);

  it("are the same every time, with names not repeated", () => {
    expect(rosterOf(WALL, ["Period 2", "Period 4", "Period 6"], 3)).toEqual(school);
    for (const list of [school, tutor])
      expect(new Set(list.map((s) => s.name)).size).toBe(list.length);
  });

  it("only call a student quiet who has had a week without practice, and keep the days honest", () => {
    for (const s of [...school, ...tutor]) {
      expect(s.days).toHaveLength(14);
      // the days since the last practice are days with none
      for (let i = 0; i < Math.min(s.since, 14); i++) expect(s.days[13 - i]).toBe(0);
      if (s.since < 14) expect(s.days[13 - s.since]).toBeGreaterThan(0);
      // by now is never more than the day
      s.byNow.forEach((m, i) => expect(m).toBeLessThanOrEqual(s.days[i]));
      s.questions.forEach((q, i) => expect(q > 0).toBe(s.days[i] > 0));
      expect(s.since <= 2 || s.since > 7).toBe(true);
      expect(s.predicted % 10).toBe(0);
      expect(s.predicted).toBeGreaterThanOrEqual(400);
      expect(s.predicted).toBeLessThanOrEqual(1600);
    }
    expect(school.filter((s) => s.since > 7).length).toBe(3);
  });

  it("start today's practice without changing the days before", () => {
    const s = school.find((x) => x.since === 1)!;
    const after = practice(s, 12);
    expect(after.since).toBe(0);
    expect(after.days.slice(0, 13)).toEqual(s.days.slice(0, 13));
    expect(after.days[13]).toBe(12);
    expect(after.byNow[13]).toBe(12);
  });
});

it("calls a quiet student what the tutor portal calls one", () => {
  expect(TUTOR_QUIET).toBe(SLIP_WORDS.quiet);
});

it("colors a tile's line by its word, never against it", () => {
  expect(toneOf("On track")).toBe("up");
  expect(toneOf("Stuck")).toBe("down");
  expect(toneOf("Quiet")).toBe("rest");
  expect(toneOf(TUTOR_QUIET)).toBe("rest");
});

it("fills every row of the wall: five across, three, and two", () => {
  for (const across of [5, 3, 2]) expect(WALL % across).toBe(0);
});
