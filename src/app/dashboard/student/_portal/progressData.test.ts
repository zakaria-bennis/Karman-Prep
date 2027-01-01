import { describe, expect, it } from "vitest";
import { STUDENTS, predict, sectionsKnown, type Student } from "./progressData";

// a real student (they have a log): an older diagnostic kept as a total only, then a full exam
const real = (exams: Student["exams"]): Student => ({
  label: "real",
  days: 20,
  exams,
  now: 0,
  testIn: null,
  log: Array.from({ length: 21 }, (_, day) => ({
    day,
    questions: 0,
    correct: 0,
    minutes: 0,
    daily10: false,
    exam: 0,
  })) as unknown as Student["log"],
});

describe("the score graph shows no made-up section scores (data audit, 2026-12-04)", () => {
  it("a real student with an exam that has only a total: the total alone", () => {
    const student = real([
      { day: 0, score: 1100 },
      { day: 10, score: 1200, rw: 610, math: 590 },
    ]);
    expect(sectionsKnown(student)).toBe(false);
    // the line runs between the exams' own totals, not the sum of a stand-in split
    const line = predict(student);
    expect(line[0].total).toBe(1100);
    // halfway: 1150, where the split's two rounded halves made 1160
    expect(line.find((p) => p.day === 5)?.total).toBe(1150);
    expect(line.find((p) => p.day === 10)?.total).toBe(1200);
    expect(line.at(-1)?.total).toBe(1200);
  });

  it("every exam with both sections: the sections are shown", () => {
    const student = real([
      { day: 0, score: 1100, rw: 560, math: 540 },
      { day: 10, score: 1200, rw: 610, math: 590 },
    ]);
    expect(sectionsKnown(student)).toBe(true);
    expect(predict(student).at(-1)).toMatchObject({ total: 1200, rw: 610, math: 590 });
  });

  it("climbs straight from one exam to the next, with no teeth from two sections rounded apart", () => {
    const line = predict(
      real([
        { day: 0, score: 1140, rw: 560, math: 580 },
        { day: 13, score: 1210, rw: 620, math: 590 },
      ])
    );
    for (let i = 1; i < 14; i++) expect(line[i].total).toBeGreaterThan(line[i - 1].total);
  });

  it("the made-up students on the design pages keep their split", () => {
    expect(sectionsKnown(STUDENTS.weeks3 as Student)).toBe(true);
  });
});
