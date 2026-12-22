import { describe, expect, it } from "vitest";
import { buildPlan, planIcs, shapeFor } from "./level-check-plan";

const skills = ["Commas", "Quadratic graphs", "Main idea"].map((name, i) => ({
  id: `s${i}`,
  name,
}));
// Monday 21 December 2026; the SAT is Saturday 6 March 2027
const today = new Date(2026, 11, 21);

describe("the level check's study plan", () => {
  it("sets the week from the hours they said they have", () => {
    expect(shapeFor(2)).toEqual({ perWeek: 3, minutes: 45 });
    expect(shapeFor(12)).toEqual({ perWeek: 6, minutes: 90 });
    expect(shapeFor(null)).toEqual({ perWeek: 4, minutes: 60 });
  });

  it("runs from tomorrow to the SAT and plans nothing on the day or after it", () => {
    const plan = buildPlan({ skills, today, satDate: "2027-03-06", hours: 5 });
    expect(plan.weeks).toHaveLength(11);
    expect(plan.weeks[0].start).toBe("2026-12-22");
    const days = plan.weeks.flatMap((w) => w.sessions.map((x) => x.day));
    expect(days.every((d) => d < "2027-03-06")).toBe(true);
    expect(plan.satDay).toBe("2027-03-06");
  });

  it("starts with their costliest skills and brings them round again", () => {
    const plan = buildPlan({ skills, today, satDate: "2027-03-06", hours: 5 });
    expect(plan.weeks[0].focus).toEqual(["Commas", "Quadratic graphs"]);
    expect(plan.weeks[0].again).toBe(false);
    expect(plan.weeks[1].focus).toEqual(["Main idea", "Commas"]);
    expect(plan.weeks[2].again).toBe(true);
  });

  it("puts a full-length exam on the Saturday of every second week, never the last", () => {
    const plan = buildPlan({ skills, today, satDate: "2027-03-06", hours: 5 });
    expect(plan.weeks.map((w) => w.exam)).toEqual([
      false,
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      false,
      true,
      false,
    ]);
    const exams = plan.weeks.flatMap((w) => w.sessions).filter((x) => x.kind === "exam");
    expect(exams.every((x) => new Date(`${x.day}T12:00:00`).getDay() === 6)).toBe(true);
    expect(plan.exams).toBe(5);
  });

  it("is eight weeks when no SAT date was given, or the date has passed", () => {
    expect(buildPlan({ skills, today, satDate: null, hours: 5 }).weeks).toHaveLength(8);
    const passed = buildPlan({ skills, today, satDate: "2026-12-05", hours: 5 });
    expect(passed.weeks).toHaveLength(8);
    expect(passed.satDay).toBeNull();
  });

  it("still plans for a student who missed nothing", () => {
    expect(buildPlan({ skills: [], today, satDate: null, hours: 2 }).weeks[0].focus).toEqual([
      "Mixed practice",
    ]);
  });

  it("writes a calendar file with one event a session and the SAT's own day", () => {
    const plan = buildPlan({ skills, today, satDate: "2027-03-06", hours: 5 });
    const ics = planIcs(plan, "https://karmanprep.com");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(plan.sessions + plan.exams + 1);
    expect(ics).toContain("DTSTART:20261222T170000\r\nDTEND:20261222T180000");
    expect(ics).toContain("SUMMARY:Karman: Commas");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270306");
  });
});
