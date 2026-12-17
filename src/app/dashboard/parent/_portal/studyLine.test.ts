import { describe, expect, it } from "vitest";
import type { DayLog } from "@/app/dashboard/student/_portal/progressData";
import { compare, dayChange, weekChange } from "./studyDays";
import { madeOf, minuteMarks, studyModel } from "./studyLine";

/** A log from minutes a day, day 0 first; `byNow` for a day is half its minutes unless given. */
const logOf = (minutes: number[], byNow: Record<number, number> = {}): DayLog[] =>
  minutes.map((m, day) => ({
    day,
    questions: m ? Math.ceil(m / 2) : 0,
    correct: m ? Math.floor(m / 3) : 0,
    minutes: m,
    byNow: byNow[day] ?? Math.round(m / 2),
    daily10: m > 0,
    exam: 0,
    pace: 0,
    sets: 0,
    fives: 0,
    challenge: false,
  }));
const studentOf = (log: DayLog[]) => ({ days: log.length - 1, log });

describe("the practice line (founder, 2026-12-17: like a stock, on the ground when no practice)", () => {
  it("totals the span and sets it beside the span before, cut at this time of day", () => {
    // fourteen days: the week before had 30 a day; this week 40 a day with today at 10 so far
    const log = logOf([30, 30, 30, 30, 30, 30, 30, 40, 40, 40, 40, 40, 40, 10], { 6: 12 });
    // now: six days of 40 and today's 10; before: six whole days of 30 and day 6, today's weekday a
    // week back, only up to this time of day (12)
    expect(compare(log, 7)).toEqual({ now: 250, before: 192 });
    const m = studyModel(studentOf(log), "7d");
    expect(m.total).toBe(250);
    expect(m.change).toBe(58);
    expect(m.points.map((p) => p.value)).toEqual([40, 40, 40, 40, 40, 40, 10]);
  });

  it("puts a day with no practice on the ground", () => {
    const m = studyModel(studentOf(logOf([20, 0, 0, 25, 0, 30, 15])), "7d");
    expect(m.points.filter((p) => p.value === 0).map((p) => p.day)).toEqual([1, 2, 4]);
    expect(minuteMarks(m.points.map((p) => p.value))[0]).toBe(0);
  });

  it("has nothing to set a new student beside", () => {
    const m = studyModel(studentOf(logOf([0, 15, 40])), null);
    expect(m.span.key).toBe("all");
    expect(m.change).toBeNull();
    expect(m.total).toBe(55);
  });

  it("shows nothing but the ground for a student who has never practiced", () => {
    const m = studyModel({ days: 0, log: [] }, null);
    expect(m.points).toEqual([{ day: 0, value: 0 }]);
    expect(m.total).toBe(0);
    expect(minuteMarks([0])).toEqual([0, 5]);
  });

  it("draws three months and longer a week a point, each the seven days ending on it", () => {
    const log = logOf(Array.from({ length: 120 }, (_, d) => (d % 7 === 0 ? 0 : 10)));
    const m = studyModel(studentOf(log), "3m");
    expect(m.weekly).toBe(true);
    expect(m.points[m.points.length - 1].day).toBe(119);
    expect(m.points[1].day - m.points[0].day).toBe(7);
    expect(m.points.every((p) => p.value === 60)).toBe(true);
    expect(studyModel(studentOf(log), "1m").weekly).toBe(false);
  });

  it("sets a day beside the same weekday a week before, today only to this time of day", () => {
    const log = logOf([10, 0, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 25], { 7: 30 });
    expect(dayChange(log, 7)).toBe(20);
    expect(dayChange(log, 14)).toBe(-5);
    expect(dayChange(log, 3)).toBeNull();
    expect(weekChange(log, 13)).toBe(20);
  });

  it("keeps the scale honest: one huge day is drawn at its size", () => {
    expect(minuteMarks([20, 30, 240, 25])).toEqual([0, 60, 120, 180, 240]);
    expect(minuteMarks([20, 30, 35])).toEqual([0, 10, 20, 30, 40]);
  });

  it("says what a day was made of from the log alone", () => {
    const [day] = logOf([30]);
    expect(madeOf({ ...day, sets: 2, challenge: true })).toBe(
      "Daily 10, 2 skill sets, Challenge question"
    );
    expect(madeOf({ ...day, daily10: false })).toBe("");
  });
});
