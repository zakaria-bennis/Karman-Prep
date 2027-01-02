import { describe, expect, it } from "vitest";
import { activity, dateOf, predict } from "@/app/dashboard/student/_portal/progressData";
import { buildStudent, type ProgressInput } from "./progress";
import { maybeExamName } from "@/lib/exams/placement";

// noon in Central time, so the day keys are stable
const NOW = Date.parse("2026-11-21T18:00:00Z");
const at = (day: string, hour = 18) => `${day}T${String(hour).padStart(2, "0")}:00:00Z`;

const base: ProgressInput = {
  nowMs: NOW,
  answers: [],
  exams: [],
  kept: [],
  dailyDays: [],
  challengeDays: [],
  sets: [],
  bursts: [],
  testDate: null,
  moves: [],
  proficientNow: 0,
};

describe("a real student's Progress record", () => {
  it("is blank with nothing answered", () => {
    const s = buildStudent(base);
    expect(s.blank).toBe(true);
    expect(s.days).toBe(0);
    expect(activity(s)).toHaveLength(1);
  });

  it("counts days from the first answer and logs each day", () => {
    const s = buildStudent({
      ...base,
      answers: [
        { at: at("2026-11-18"), correct: true, seconds: 60 },
        { at: at("2026-11-18"), correct: false, seconds: 600 },
        { at: at("2026-11-20"), correct: true, seconds: 30 },
      ],
      dailyDays: ["2026-11-20"],
      challengeDays: ["2026-11-18"],
      sets: [at("2026-11-18")],
      testDate: "2026-12-05",
      proficientNow: 4,
    });
    expect(s.days).toBe(3);
    expect(s.testIn).toBe(14);
    const log = activity(s);
    expect(log.map((l) => l.questions)).toEqual([2, 0, 1, 0]);
    expect(log[0]).toMatchObject({ correct: 1, sets: 1, challenge: true, daily10: false });
    // a long answer counts for two minutes at most: 60 + 120 seconds
    expect(log[0].minutes).toBe(3);
    expect(log[0].pace).toBe(90);
    expect(log[2].daily10).toBe(true);
    expect(log.map((l) => l.proficient)).toEqual([4, 4, 4, 4]);
  });

  it("keeps each day's minutes up to this time of day, so today is set beside like with like", () => {
    // now is noon in Central; a day a week back had a morning answer and an evening one
    const s = buildStudent({
      ...base,
      answers: [
        { at: at("2026-11-14", 15), correct: true, seconds: 120 },
        { at: at("2026-11-14", 23), correct: true, seconds: 120 },
        { at: at("2026-11-21", 16), correct: true, seconds: 60 },
      ],
    });
    const log = activity(s);
    expect(log[0]).toMatchObject({ minutes: 4, byNow: 2 });
    expect(log[7]).toMatchObject({ minutes: 1, byNow: 1 });
  });

  it("draws the score straight between real exams, with their own sections", () => {
    const s = buildStudent({
      ...base,
      exams: [
        { at: at("2026-11-11"), total: 1200, rw: 600, math: 600, right: 70, asked: 98 },
        { at: at("2026-11-21"), total: 1300, rw: 640, math: 660, right: 80, asked: 98 },
      ],
    });
    expect(s.exams.map((e) => e.day)).toEqual([0, 10]);
    expect(s.now).toBe(1300);
    const line = predict(s);
    expect(line[0]).toEqual({ day: 0, total: 1200, rw: 600, math: 600 });
    expect(line[5]).toEqual({ day: 5, total: 1250, rw: 620, math: 630 });
    expect(line.at(-1)).toEqual({ day: 10, total: 1300, rw: 640, math: 660 });
    expect(activity(s)[10]).toMatchObject({ exam: 2, questions: 98, correct: 80 });
  });

  it("carries the old mistake an exam showed gone", () => {
    const mended = { name: "Circle equations", total: 2 };
    const exams = [
      { at: at("2026-11-11"), total: 1200 },
      { at: at("2026-11-21"), total: 1300, mended },
    ];
    expect(buildStudent({ ...base, exams }).exams.map((e) => e.mended)).toEqual([
      undefined,
      mended,
    ]);
  });

  it("names the day's exam by its form, never by how many exams came before", () => {
    const s = buildStudent({
      ...base,
      exams: [
        { at: at("2026-11-11"), total: 1000, rw: 500, math: 500, form: 99 },
        { at: at("2026-11-21"), total: 1100, rw: 550, math: 550, form: 4 },
      ],
    });
    expect(activity(s)[0]).toMatchObject({ exam: 1, examForm: 99 });
    expect(activity(s)[10]).toMatchObject({ exam: 2, examForm: 4 });
    expect(s.exams.map((e) => e.form)).toEqual([99, 4]);
    expect(maybeExamName(activity(s)[0].examForm)).toBe("Placement exam");
    // stored exam 4 is shown as Exam 12 (placement.ts)
    expect(maybeExamName(activity(s)[10].examForm)).toBe("Full-length exam 12");
    expect(maybeExamName(undefined)).toBe("Full-length exam");
  });

  it("has no prediction with one exam", () => {
    const s = buildStudent({ ...base, exams: [{ at: at("2026-11-20"), total: 1100 }] });
    expect(s.now).toBe(0);
    expect(predict(s)).toEqual([]);
  });
});

describe("the day a record counts to: read per request in Central, never fixed when a module loaded", () => {
  // the same answer, read one minute either side of midnight Central (Dec 8 into Dec 9, CST)
  const answers = [{ at: at("2026-12-07"), correct: true, seconds: 60 }];
  const before = buildStudent({ ...base, nowMs: Date.parse("2026-12-09T05:59:00Z"), answers });
  const after = buildStudent({ ...base, nowMs: Date.parse("2026-12-09T06:01:00Z"), answers });

  it("carries its own Central day", () => {
    expect(before.today).toBe("2026-12-08");
    expect(after.today).toBe("2026-12-09");
    expect([before.days, after.days]).toEqual([1, 2]);
  });

  it("dates the log from that day, whatever the clock where the page draws it", () => {
    const shown = (s: typeof before, day: number) => dateOf(s, day).toDateString();
    expect(shown(before, before.days)).toBe(new Date(2026, 11, 8).toDateString());
    expect(shown(after, after.days)).toBe(new Date(2026, 11, 9).toDateString());
    // the first day is the same calendar day either side of midnight
    expect(shown(before, 0)).toBe(shown(after, 0));
    expect(shown(after, 0)).toBe(new Date(2026, 11, 7).toDateString());
  });
});

describe("each day's Platinum skills", () => {
  const move = (when: string, from: number, to: number, skillId = "ma-skill-a") => ({
    completed_at: when,
    level: { skillId, from, to },
    moves: null,
  });

  it("walks back from today's through the moves, at the Central midnight", () => {
    const s = buildStudent({
      ...base,
      answers: [{ at: at("2026-11-19"), correct: true, seconds: 60 }],
      proficientNow: 12,
      // Nov 20, 9 pm in Central is the 21st in UTC
      moves: [move("2026-11-21T03:00:00Z", 3, 4), move(at("2026-11-19"), 1, 2)],
    });
    expect(activity(s).map((l) => l.proficient)).toEqual([11, 12, 12]);
  });

  it("nothing improved today when nothing moved today, whatever the levels are", () => {
    const s = buildStudent({
      ...base,
      answers: [{ at: at("2026-11-19"), correct: false, seconds: 60 }],
      proficientNow: 12,
    });
    expect(activity(s).map((l) => l.proficient)).toEqual([12, 12, 12]);
  });
});

describe("the student's own midnight", () => {
  // half past midnight in Central on the 9th: half past ten on the 8th in Los Angeles
  const input = {
    ...base,
    nowMs: Date.parse("2026-12-09T06:30:00Z"),
    answers: [{ at: "2026-12-09T05:50:00Z", correct: true, seconds: 60 }],
  };
  it("ends the day where the student is, and every answer sits on its own day there", () => {
    const west = buildStudent({ ...input, zone: "America/Los_Angeles" });
    expect([west.today, west.days, west.log?.map((l) => l.questions)]).toEqual([
      "2026-12-08",
      0,
      [1],
    ]);
    const central = buildStudent(input);
    expect([central.today, central.days, central.log?.map((l) => l.questions)]).toEqual([
      "2026-12-09",
      1,
      [1, 0],
    ]);
  });
});
