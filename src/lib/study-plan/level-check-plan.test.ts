import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  buildPlan,
  dayTitle,
  defaultStudyDays,
  minutesText,
  planIcs,
  skillOrder,
} from "./level-check-plan";
import { EXAM_MINUTES } from "./minutes";

const known = [
  { id: "rw-main-idea", right: 0, total: 2 },
  { id: "m-circles", right: 0, total: 1 },
  { id: "rw-key-details", right: 1, total: 1 },
];
// Monday 21 December 2026; the SAT is Saturday 6 March 2027
const today = new Date(2026, 11, 21);
const plan = () => buildPlan({ known, today, satDate: "2027-03-06", hours: 5 });
const all = (p = plan()) => p.weeks.flatMap((w) => w.days);

describe("the level check's study plan", () => {
  it("takes the missed skills first, then the untested, then the ones answered right", () => {
    const { list, missed } = skillOrder(known);
    expect(SKILLS72.some((x) => x.id === "m-circles")).toBe(true);
    expect(list.slice(0, 2).map((x) => x.id)).toEqual(["rw-main-idea", "m-circles"]);
    expect(missed).toBe(2);
    expect(list.at(-1)?.id).toBe("rw-key-details");
    expect(list).toHaveLength(SKILLS72.length);
  });

  it("leaves out a skill that is already Proficient", () => {
    expect(skillOrder([{ id: "rw-main-idea", level: 3 }]).list).toHaveLength(SKILLS72.length - 1);
  });

  it("runs from tomorrow to the SAT, which is its own day, and plans nothing after it", () => {
    const p = plan();
    expect(p.weeks).toHaveLength(11);
    expect(p.weeks[0].days[0].day).toBe("2026-12-22");
    expect(all(p).at(-1)).toMatchObject({ day: "2027-03-06", kind: "sat" });
  });

  it("studies only on the days chosen", () => {
    const p = buildPlan({ known, today, satDate: "2027-03-06", hours: 5, studyDays: [1, 3] });
    const busy = all(p).filter((d) => d.kind !== "rest" && d.kind !== "sat");
    expect(busy.every((d) => [1, 3].includes(new Date(`${d.day}T12:00:00`).getDay()))).toBe(true);
    expect(defaultStudyDays(2)).toHaveLength(3);
    expect(defaultStudyDays(5)).toHaveLength(5);
  });

  it("times a day by its work: the Daily 10, the Challenge, and at most three more", () => {
    for (const hours of [2, 5, 8, 12])
      for (const d of all(buildPlan({ known, today, satDate: "2027-03-06", hours }))) {
        expect(d.minutes).toBe(d.work.reduce((n, x) => n + x.minutes, 0));
        const own = d.work.filter((x) => x.type !== "daily" && x.type !== "challenge");
        expect(own.length).toBeLessThanOrEqual(3);
        if (d.kind !== "exam") expect(d.minutes).toBeLessThanOrEqual(65);
        // no single piece but an exam is longer than a quarter of an hour
        if (d.kind !== "exam")
          expect(Math.max(0, ...d.work.map((x) => x.minutes))).toBeLessThan(16);
      }
    // five hours a week comes to about an hour a study day, exam days counted
    expect(plan().average).toBe(60);
  });

  it("starts a new skill with its lesson and brings its set on a later day", () => {
    const [first, second] = all().filter((d) => d.kind === "practice");
    expect(first.work.map((x) => x.type)).toEqual(["daily", "challenge", "lesson"]);
    expect(first.work[2].skill?.id).toBe("rw-main-idea");
    expect(second.work.at(-1)).toMatchObject({ type: "set", skill: { id: "rw-main-idea" } });
  });

  it("gives an exam its own day and length, a review after it, and none in the last week", () => {
    const p = plan();
    const exams = all(p).filter((d) => d.kind === "exam");
    expect(exams.every((d) => d.minutes === EXAM_MINUTES && d.skills.length === 0)).toBe(true);
    expect(exams.every((d) => new Date(`${d.day}T12:00:00`).getDay() === 6)).toBe(true);
    expect(p.exams).toBe(5);
    expect(p.weeks.at(-1)?.days.some((d) => d.kind === "exam")).toBe(false);
    const busy = all(p).filter((d) => d.kind !== "rest");
    expect(busy[busy.findIndex((d) => d.kind === "exam") + 1].kind).toBe("review");
  });

  it("goes light before the SAT and rests the day before", () => {
    const days = all();
    expect(days.find((d) => d.day === "2027-03-05")?.kind).toBe("rest");
    expect(days.filter((d) => d.kind === "light")).toHaveLength(2);
  });

  it("names every practice day's skills and says how many of the skills it reaches", () => {
    const p = plan();
    const practice = all(p).filter((d) => d.kind === "practice");
    expect(practice.every((d) => d.skills.length >= 1)).toBe(true);
    expect(practice[0].skills[0].name).toBe("Central ideas");
    expect(p.toCover).toBe(SKILLS72.length);
    expect(p.covered).toBeGreaterThan(40);
  });

  it("is eight weeks when no SAT date was given, or the date has passed", () => {
    expect(buildPlan({ known, today, satDate: null, hours: 5 }).weeks).toHaveLength(8);
    const passed = buildPlan({ known, today, satDate: "2026-12-05", hours: 5 });
    expect(passed.weeks).toHaveLength(8);
    expect(passed.satDay).toBeNull();
  });

  it("says a day's length and name plainly", () => {
    expect(minutesText(45)).toBe("45 min");
    expect(minutesText(60)).toBe("1 h");
    expect(minutesText(135)).toBe("2 h 15");
    expect(dayTitle({ day: "", kind: "exam", minutes: 145, skills: [], work: [] })).toBe(
      "Full-length exam"
    );
  });

  it("writes a calendar file with one event a study day and the SAT's own day", () => {
    const p = plan();
    const ics = planIcs(p.weeks, "https://karmanprep.com");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(all(p).filter((d) => d.kind !== "rest").length);
    expect(ics).toContain("DTSTART:20261222T170000");
    expect(ics).toContain("SUMMARY:Karman: Central ideas");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270306");
  });
});
