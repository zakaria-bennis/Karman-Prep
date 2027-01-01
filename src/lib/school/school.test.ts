import { describe, expect, it, vi } from "vitest";
import { today } from "@/app/school/_portal/dates";
import type { AssignmentRow } from "./homework";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

const {
  SCHOOL_EXAM_LIMIT,
  beforeTheyJoined,
  countsFor,
  completionFor,
  finishedExams,
  finishedRuns,
  homeworkHref,
  homeworkTitle,
  isFor,
} = await import("./homework");
const { PLAN_ENTITLEMENTS } = await import("@/lib/plans/catalog");
const { JOIN_CODE_PATTERN, makeJoinCode, normalizeJoinCode, standingOf, timeLeft } =
  await import("./terms");

describe("school terms", () => {
  it("makes six-character codes without look-alikes", () => {
    for (let i = 0; i < 200; i += 1) expect(makeJoinCode()).toMatch(JOIN_CODE_PATTERN);
    expect(makeJoinCode(() => new Uint8Array([0, 1, 2, 3, 4, 31]))).toBe("ABCDE9");
    expect(normalizeJoinCode(" lkv-3pq ")).toBe("LKV3PQ");
    expect(JOIN_CODE_PATTERN.test("LKV0PQ")).toBe(false);
  });
});

describe("school homework", () => {
  const assignment = {
    id: "a1",
    class_id: "c1",
    kind: "skill_practice" as const,
    target_id: "m-percentages",
    title: "Practice: Percentages",
    due_on: "2026-11-11",
    created_at: "2026-11-08T10:00:00Z",
  };

  it("titles each kind of work from the skills and the Domains", () => {
    expect(homeworkTitle("skill_practice", "m-percentages")).toBe("Practice: Percentages");
    expect(homeworkTitle("domain_quiz", "algebra")).toBe("Domain quiz: Algebra");
    expect(homeworkTitle("full_length_test", null)).toBe("Full-length practice test");
    expect(homeworkTitle("skill_practice", "nope")).toBeNull();
    // an old sub-skill id is no longer offered for new work
    expect(homeworkTitle("skill_practice", "ma-skill-percentages--change")).toBeNull();
    expect(homeworkTitle("full_length_test", "algebra")).toBeNull();
  });

  it("opens a skill's page in the Library, for new and old assignments alike", () => {
    const page = "/dashboard/student?page=library&skill=m-percentages";
    expect(homeworkHref("skill_practice", "m-percentages")).toBe(page);
    expect(homeworkHref("skill_practice", "ma-skill-percentages--change")).toBe(page);
    expect(homeworkHref("skill_practice", "ma-skill-percentages")).toBe(page);
    // a Domain quiz opens over the portal
    expect(homeworkHref("domain_quiz", "algebra")).toBeNull();
    expect(homeworkHref("full_length_test", null)).toBe("/learn/tests");
  });

  it("is the whole class's, or only the students' it was sent to", () => {
    expect(isFor({ student_user_ids: null }, "u1")).toBe(true);
    expect(isFor({ student_user_ids: ["u1", "u2"] }, "u1")).toBe(true);
    expect(isFor({ student_user_ids: ["u2"] }, "u1")).toBe(false);
  });

  it("counts a skill set on the skill finished after the assignment", () => {
    expect(completionFor(assignment, [])).toBeNull();
    expect(
      completionFor(assignment, [
        { skill_id: "set72:m-percentages", completed_at: "2026-11-07T10:00:00Z" },
      ])
    ).toBeNull();
    expect(
      completionFor(assignment, [
        { skill_id: "set72:m-linear-functions", completed_at: "2026-11-09T10:00:00Z" },
        { skill_id: "set72:m-percentages", completed_at: "2026-11-09T11:00:00Z" },
      ])
    ).toBe("2026-11-09T11:00:00Z");
    // a set on one of its old sub-skills counts too
    expect(
      completionFor(assignment, [
        { skill_id: "ma-skill-percentages--of", completed_at: "2026-11-09T12:00:00Z" },
      ])
    ).toBe("2026-11-09T12:00:00Z");
    expect(
      completionFor({ ...assignment, kind: "domain_quiz", target_id: "algebra" }, [])
    ).toBeNull();
  });

  it("reads an assignment the same before and after its migration", () => {
    const old = { ...assignment, target_id: "ma-skill-percentages--change" };
    const done = [{ skill_id: "set72:m-percentages", completed_at: "2026-11-09T10:00:00Z" }];
    expect(completionFor(old, done)).toBe("2026-11-09T10:00:00Z");
    expect(completionFor(assignment, done)).toBe("2026-11-09T10:00:00Z");
  });

  it("counts a finished Domain quiz on that Domain, never a practice set with the same id", () => {
    const quiz = { ...assignment, kind: "domain_quiz" as const, target_id: "algebra" };
    expect(
      completionFor(quiz, [{ skill_id: "algebra", completed_at: "2026-11-09T10:00:00Z" }])
    ).toBeNull();
    expect(
      completionFor(
        quiz,
        finishedRuns([
          { kind: "domain-quiz", scope: "algebra", completed_at: "2026-11-09T10:00:00Z" },
        ])
      )
    ).toBe("2026-11-09T10:00:00Z");
  });

  it("counts the next full-length exam finished after a full-length test was assigned", () => {
    const test = { ...assignment, kind: "full_length_test" as const, target_id: null };
    expect(
      completionFor(test, finishedExams([{ completed_at: "2026-11-07T10:00:00Z" }], null))
    ).toBeNull();
    expect(
      completionFor(test, [
        { skill_id: "set72:m-percentages", completed_at: "2026-11-09T10:00:00Z" },
        ...finishedExams([{ completed_at: "2026-11-10T10:00:00Z" }], null),
      ])
    ).toBe("2026-11-10T10:00:00Z");
  });

  it("counts only the exams the plan opened", () => {
    const test = { ...assignment, kind: "full_length_test" as const, target_id: null };
    const sittings = [
      { started_at: "2026-11-01T10:00:00Z", completed_at: "2026-11-01T13:00:00Z" },
      { started_at: "2026-11-12T10:00:00Z", completed_at: "2026-11-12T13:00:00Z" },
    ];
    // with one exam open, the second (opened past the limit) does not count
    expect(completionFor(test, finishedExams(sittings, 1))).toBeNull();
    expect(completionFor(test, finishedExams(sittings, 2))).toBe("2026-11-12T13:00:00Z");
    expect(completionFor(test, finishedExams(sittings, null))).toBe("2026-11-12T13:00:00Z");
  });

  it("reads the full-length limit from the plan a school seat gives", () => {
    expect(SCHOOL_EXAM_LIMIT).toBe(PLAN_ENTITLEMENTS.practice.fullLengthTestLimit);
  });
});

describe("where a school stands", () => {
  const on = (over: Partial<Parameters<typeof standingOf>[0]> = {}) =>
    standingOf({ until: "2027-08-31", paidAt: null, closedAt: null, ...over }, "2027-08-31");
  it("is free or paid through its last day, then over, and closed whatever the day", () => {
    expect(on()).toBe("free");
    expect(on({ paidAt: "2026-09-01T00:00:00Z" })).toBe("paid");
    expect(on({ until: "2027-08-30", paidAt: "2026-09-01T00:00:00Z" })).toBe("over");
    expect(on({ closedAt: "2027-01-01T00:00:00Z" })).toBe("closed");
  });
});

describe("the time left", () => {
  it("counts whole days to the end date and their share of a year", () => {
    const left = timeLeft("2027-08-31", "2026-11-12");
    expect(left.days).toBe(292);
    expect(left.share).toBeCloseTo(292 / 365);
  });

  it("loses no day in the evening, when it is tomorrow in London already", () => {
    const evening = new Date("2026-11-13T02:30:00Z"); // 8:30 pm Central, November 12
    expect(timeLeft("2026-11-20", today(evening)).days).toBe(8);
  });

  it("never goes below zero once the year has ended", () => {
    expect(timeLeft("2026-01-01", "2026-11-12")).toEqual({
      days: 0,
      share: 0,
    });
  });

  it("caps the share at a full ring", () => {
    expect(timeLeft("2028-06-01", "2026-11-12").share).toBe(1);
  });
});

describe("work a class shares", () => {
  const shared: AssignmentRow = {
    id: "a1",
    class_id: "c1",
    kind: "skill_practice",
    target_id: "m-linear-functions",
    title: "Practice: Linear functions",
    due_on: "2026-12-10",
    created_at: "2026-12-01T10:00:00Z",
    question_ids: ["q1", "q2"],
  };
  const done = (skill_id: string) => [{ skill_id, completed_at: "2026-12-02T10:00:00Z" }];

  it("is finished by that very set, not by the student's own on the same skill", () => {
    expect(completionFor(shared, done("set72:m-linear-functions"))).toBeNull();
    expect(completionFor(shared, done("class:a2"))).toBeNull();
    expect(completionFor(shared, done("class:a1"))).toBe("2026-12-02T10:00:00Z");
    // personalized: any set of their own on the skill
    const own = { ...shared, question_ids: null };
    expect(completionFor(own, done("set72:m-linear-functions"))).toBe("2026-12-02T10:00:00Z");
    expect(completionFor(own, done("class:a1"))).toBeNull();
  });

  it("counts a student it was set to, not one moved here who did the same for another class", () => {
    const moved = "2026-12-20T15:00:00Z";
    const did = "2026-12-05T10:00:00Z";
    const own = { ...shared, question_ids: null };
    expect(countsFor(own, [{ joined_at: moved }], did)).toBe(false);
    expect(countsFor(own, [{ joined_at: moved }], null)).toBe(false);
    // the class's own questions: only a student who was given them can have done them
    expect(countsFor(shared, [{ joined_at: moved }], did)).toBe(true);
    // still out when they came
    expect(countsFor(own, [{ joined_at: "2026-12-09T15:00:00Z" }], null)).toBe(true);
  });

  it("was never a new student's when it was due before they joined (Central days)", () => {
    expect(beforeTheyJoined(shared, "2026-12-11T15:00:00Z")).toBe(true);
    expect(beforeTheyJoined(shared, "2026-12-10T15:00:00Z")).toBe(false);
    // 11 PM on the 10th in Chicago
    expect(beforeTheyJoined(shared, "2026-12-11T05:00:00Z")).toBe(false);
  });
});
