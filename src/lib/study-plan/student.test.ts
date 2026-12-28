import { describe, expect, it } from "vitest";
import { madeUp } from "@/lib/student-profile/made-up";
import { buildDay } from "./engine";
import { buildPlan, dateOf } from "./level-check-plan";
import { openingExam, openingOf, studentOf, studyChoice, weekOf } from "./student";
import type { PlanRun } from "./work";

const CHECK = "2026-12-22";
const tested = [
  { id: "m-circles", right: 0, total: 2 },
  { id: "rw-main-idea", right: 0, total: 1 },
  { id: "m-percentages", right: 1, total: 1 },
];
const check: PlanRun = { day: CHECK, mode: null, skillId: null, rose: false, tested };
const choice = { hours: 5, days: [1, 2, 3, 4, 6] };
const base = {
  today: "2026-12-23",
  levels: {},
  answers: [],
  toReview: ["m-circles"],
  runs: [check],
  scores: [],
  exams: [],
  goal: null,
  satDate: null,
  choice,
  packs: [],
};

describe("the first week", () => {
  it("gives each day the skills the result page shows for it", () => {
    const page = buildPlan({
      known: tested,
      today: dateOf(CHECK),
      satDate: null,
      hours: choice.hours,
      studyDays: choice.days,
    }).weeks[0].days;
    const student = studentOf(base);
    expect(page.some((d) => d.skills.length > 0)).toBe(true);
    for (const d of page) {
      const tasks = buildDay({ day: d.day, student, history: [], focus: null });
      expect(tasks.filter((t) => t.type !== "review").map((t) => t.skillId)).toEqual(
        d.skills.map((s) => s.id)
      );
    }
  });
  it("has the exam on the day the page shows, until it is taken", () => {
    const opening = openingOf(base);
    expect(openingExam(opening, "2026-12-23", [])).toBe("2026-12-26");
    expect(openingExam(opening, "2026-12-23", ["2026-12-23"])).toBeNull();
    expect(openingExam(opening, "2026-12-27", [])).toBeNull();
  });
  it("is empty without a level check", () => {
    expect(openingOf({ ...base, runs: [] })).toEqual([]);
  });
});

it("sizes the day by the hours they gave", () => {
  const size = (hours: number | null, days: number[]) => studyChoice({ hours, days }).size;
  expect(size(2, [1, 3, 6])).toBe(1);
  expect(size(5, [1, 2, 3, 4, 6])).toBe(2);
  expect(size(12, [0, 1, 2, 3, 4, 6])).toBe(3);
  expect(studyChoice(null)).toMatchObject({ size: 2, examDay: 6 });
  expect(studyChoice({ hours: 5, days: [1, 4] }).examDay).toBe(4);
});

it("changes the mix when two exams in a row come out the same", () => {
  const exam = (completed_at: string, total: number) => ({
    completed_at,
    form: 1,
    total,
    reinforce: [],
  });
  const tilt = (second: number) =>
    studentOf({ ...base, exams: [exam("2026-12-01", 1100), exam("2026-12-15", second)] }).tilt;
  expect(tilt(1110)).toBe("lessons");
  expect(tilt(1160)).toBeNull();
});

it("counts the plan's weeks from Sunday", () => {
  expect(weekOf("2026-12-26", "2026-12-26")).toBe(1);
  expect(weekOf("2026-12-26", "2026-12-27")).toBe(2);
  expect(weekOf("2027-03-10", "2027-03-15")).toBe(2);
});

describe("the student profile in the plan", () => {
  const of = (hidden: Parameters<typeof madeUp>[0]) =>
    studentOf({ ...base, runs: [], answers: madeUp(hidden, 1003) });
  it("times a student whom the clock costs points, and no other", () => {
    expect(of("timed-gap")).toMatchObject({ clock: true, tilt: "trials" });
    expect(of("runs-out")).toMatchObject({ clock: true, tilt: "trials" });
    expect(of("none")).toMatchObject({ clock: false, tilt: null });
  });
  it("does not take guesses for knowledge", () => {
    const guessing = (hidden: Parameters<typeof madeUp>[0]) =>
      Array.from({ length: 10 }, (_, n) =>
        studentOf({ ...base, runs: [], answers: madeUp(hidden, 1000 + n) })
      ).flatMap((s) => Object.values(s.skills).filter((x) => x.reading === "guessing")).length;
    expect(guessing("guesses")).toBeGreaterThan(20);
    expect(guessing("none")).toBeLessThan(5);
    expect(guessing("fast-and-good")).toBe(0);
  });
});
