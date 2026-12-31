import { describe, expect, it } from "vitest";
import type { PortalData } from "@/lib/portal/data";
import { dayView, examOn, mendedLine } from "./today";

const TUE = "2026-12-22";
const task = (id: string, from: number, state: string, over: object = {}) => ({
  id: `${from}:${id}`,
  kind: "math",
  sort: "skill",
  name: id,
  much: "8 questions",
  state,
  from,
  href: null,
  task: { type: "set", skillId: id, id, locked: false },
  ...over,
});
const log = (day: number, over: object = {}) => ({
  day,
  daily10: false,
  challenge: false,
  ...over,
});
const read = (over: object = {}) =>
  ({
    prefs: { studyPlan: { hours: 5, days: [1, 2, 3, 4, 5] } },
    today: { dailyDone: true, challengeDone: false, kept: true },
    student: { log: [log(0), log(1, { daily10: true }), log(2)] },
    homework: {
      work: [
        task("Slope", -1, "closed"),
        task("Slope", 0, "done"),
        task("Circles", 0, "todo"),
        task("Hidden", 0, "todo", { task: { type: "set", skillId: "x", id: "x", locked: true } }),
        task("Tomorrow", 1, "todo"),
      ],
      plan: { examDue: null, examForm: 99 },
    },
    ...over,
  }) as unknown as PortalData;

describe("the student's day, as a parent sees it", () => {
  it("lists the student's own Today: done first, and never what waits behind the trial", () => {
    const d = dayView(read(), TUE);
    expect(d.tasks.map((t) => [t.name, t.state])).toEqual([
      ["Daily 10", "done"],
      ["Slope", "done"],
      ["Challenge", "todo"],
      ["Circles", "todo"],
    ]);
    // a piece carried from Monday and done today is one piece of the week
    expect(d).toMatchObject({ done: 2, of: 4, minutesLeft: 20, rest: false, failed: false });
    expect(d.week).toEqual({ done: 1, given: 2, late: 0 });
  });

  it("counts as late what this week missed, unless it was done on a later day", () => {
    const work = [
      task("Slope", -1, "missing"),
      task("Circles", -1, "missing"),
      task("Circles", 0, "done"),
      task("Older", -5, "missing"),
    ];
    const { week } = dayView(read({ homework: { work, plan: null } }), TUE);
    expect(week).toEqual({ done: 1, given: 2, late: 1 });
  });

  it("carries nothing private: no reason, skill id, aim or link", () => {
    const [first] = dayView(read(), TUE).tasks;
    expect(Object.keys(first).sort()).toEqual(["id", "kind", "much", "name", "sort", "state"]);
  });

  it("reads a past day from its own log, without today's work on it", () => {
    const d = dayView(read(), TUE, "2026-12-21");
    expect(d.tasks.map((t) => [t.name, t.state])).toEqual([
      ["Daily 10", "done"],
      ["Challenge", "todo"],
      ["Slope", "todo"],
    ]);
    expect(d.week).toEqual({ done: 0, given: 1, late: 0 });
  });

  it("knows a day off, unless the exam is due on it", () => {
    const SUN = "2026-12-20";
    expect(dayView(read(), SUN).rest).toBe(true);
    const due = read();
    due.homework!.plan!.examDue = SUN;
    const d = dayView(due, SUN);
    expect(d.rest).toBe(false);
    expect(d.tasks.map((t) => t.name)).toContain("Full-length exam");
  });

  it("keeps a class's late homework apart from today's count", () => {
    const d = dayView(
      read({
        homework: {
          work: [task("Percent", -2, "missing", { task: undefined })],
          classes: [],
        },
      }),
      TUE
    );
    expect(d.tasks.at(-1)).toMatchObject({ name: "Percent", state: "late" });
    expect(d).toMatchObject({ done: 1, of: 2, rest: false });
  });

  it("says when the work did not load", () => {
    expect(dayView(read({ homework: { work: [], failed: true } }), TUE).failed).toBe(true);
  });
});

describe("the exam of the day", () => {
  const mended = { name: "Circle equations", total: 2 };
  const student = {
    days: 10,
    exams: [
      { day: 4, score: 1200, mended },
      { day: 10, score: 1260 },
    ],
  };

  it("carries only that exam's own mended mistake", () => {
    expect(examOn(student, "2027-01-12", "2027-01-06")).toMatchObject({ score: 1200, mended });
    expect(examOn(student, "2027-01-12", "2027-01-12")?.mended).toBeUndefined();
    expect(examOn(student, "2027-01-12", "2027-01-11")).toBeNull();
  });

  it("says the skill and the count, never what the mistake was", () => {
    expect(mendedLine("Maya", mended)).toBe(
      "2 of 2 right on Circle equations, where Maya used to make a mistake."
    );
  });
});
