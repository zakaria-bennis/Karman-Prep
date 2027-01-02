// What a status may say about the student: only what their own record shows. Invented answers.
import { describe, expect, it } from "vitest";
import { improvingSkills, statusFacts } from "./status-facts";
import type { StudentView } from "./types";

const NOW = Date.parse("2026-12-20T18:00:00Z");
const sitting = (day: number, skill: string, right: number, of: number) => ({
  day,
  asked: Array.from({ length: of }, (_, i) => ({ skill, right: i < right, seconds: 60 })),
});
const student = {
  days: 60,
  sittings: [
    sitting(58, "Verb tense", 9, 10),
    sitting(57, "Radians", 1, 3),
    sitting(56, "Probability", 5, 10),
    sitting(30, "Verb tense", 5, 10),
    sitting(30, "Radians", 0, 3),
    sitting(29, "Probability", 5, 10),
    sitting(2, "Probability", 0, 10),
  ],
} as unknown as StudentView["student"];
const view = {
  student,
  exam: {
    at: "2026-12-18T18:00:00Z",
    total: 1390,
    change: 40,
    reading: { score: 690, change: 10 },
    math: { score: 700, change: 30 },
    costly: [{ name: "Radians", points: 30, missed: 2, total: 2 }],
  },
  findings: {
    teach: [
      { name: "Verb tense", missed: 1, of: 10 },
      { name: "Radians", missed: 5, of: 6 },
    ],
    habit: "slips",
  },
  homework: [
    { title: "Practice: Radians", state: "done", doneAt: "2026-12-19T00:00:00Z" },
    { title: "Probability", state: "done", doneAt: "2026-11-01T00:00:00Z" },
    { title: "Exam 4", state: "open", doneAt: null },
  ],
  last: { id: "b", at: "2026-12-13T18:00:00Z" },
  testDate: "2027-03-13",
} as unknown as StudentView;

describe("statusFacts", () => {
  it("calls a skill improving only with enough answers on both sides", () => {
    expect(improvingSkills(student)).toEqual([{ skill: "Verb tense", from: 50, to: 90 }]);
  });

  it("reads the exam, the homework since the last session, the week and what is left", () => {
    const f = statusFacts(view, NOW);
    expect(f.exam).toMatchObject({ total: 1390, change: 40, reading: 690, math: 700, fresh: true });
    expect(f.done).toEqual(["Radians"]);
    expect(f.open).toEqual(["Exam 4"]);
    expect(f.week).toEqual({ answered: 23, right: 65 });
    expect(f.weak).toEqual([{ skill: "Radians", missed: 5, of: 6 }]);
    expect(f.habit).toBe("small slips on skills that are already solid");
    expect(f.sat).toBe("2027-03-13");
  });

  it("says nothing it does not know", () => {
    const f = statusFacts(
      {
        student: { days: 1 } as StudentView["student"],
        exam: null,
        findings: null,
        homework: [],
        last: null,
        testDate: "2026-01-01",
      },
      NOW
    );
    expect(f).toEqual({
      exam: null,
      done: [],
      open: [],
      ahead: [],
      week: null,
      improving: [],
      weak: [],
      habit: null,
      sat: null,
    });
  });

  it("calls only homework from before the session, or late, open from earlier", () => {
    const set = (title: string, state: string, dueOn: string | null, setAt: string) => ({
      ...{ title, state, dueOn, setAt, doneAt: null },
    });
    const homework = [
      set("Practice: Radians", "open", "2026-12-26", "2026-12-20T17:00:00Z"),
      set("Practice: Volume", "late", "2026-12-15", "2026-12-10T17:00:00Z"),
      set("Practice: Percentages", "open", null, "2026-12-10T17:00:00Z"),
      set("Practice: Probability", "late", "2026-12-19", "2026-12-17T17:00:00Z"),
    ] as unknown as StudentView["homework"];
    const f = statusFacts({ ...view, homework }, NOW, "2026-12-16T18:00:00Z");
    expect(f.open).toEqual(["Volume", "Percentages"]);
    expect(f.ahead).toEqual([
      { name: "Probability", due: "2026-12-19" },
      { name: "Radians", due: "2026-12-26" },
    ]);
  });
});
