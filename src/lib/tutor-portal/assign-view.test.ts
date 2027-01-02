import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { dueForNext, groupOf, initials, weakSpots, type AssignStudent } from "./assign-view";

const [A, B, C] = SKILLS72;

const student = (
  over: Partial<AssignStudent> & { lastAt?: string | null }
): AssignStudent & {
  lastAt?: string | null;
} => ({
  id: "u",
  clerkId: "c",
  name: "Leo Martinez",
  first: "Leo",
  last: null,
  start: null,
  weak: [],
  weakFrom: null,
  taken: [],
  locked: [],
  next: null,
  open: [],
  ...over,
});
const weak = (id: string) => ({ id, name: "x", students: null });

describe("two letters for a person", () => {
  it("takes the first and the last name", () => {
    expect(initials("Leo Martinez")).toBe("LM");
    expect(initials("  ana maria de la cruz ")).toBe("AC");
  });

  it("takes two letters of a single name, and nothing of no name", () => {
    expect(initials("Priya")).toBe("PR");
    expect(initials("")).toBe("");
  });
});

describe("a student's weak spots", () => {
  it("lists the exam's costliest skills first, then practice, each once", () => {
    const got = weakSpots({
      reinforce: [{ skillId: B.id }, { skillId: "not-a-skill" }],
      weakest: [{ skill: A.name }, { skill: B.name }, { skill: "Unknown" }],
    });
    expect(got.map((s) => s.id)).toEqual([B.id, A.id]);
  });

  it("stops at the most it lists", () => {
    const got = weakSpots({
      reinforce: SKILLS72.slice(0, 9).map((s) => ({ skillId: s.id })),
      weakest: [],
    });
    expect(got).toHaveLength(5);
  });
});

describe("the whole class", () => {
  const forms = [11, 15, 7, 3];
  const klass = [
    student({
      last: { total: 1280, form: 7 },
      lastAt: "2026-12-10",
      taken: [11, 15, 7],
      weak: [weak(A.id), weak(B.id)],
    }),
    student({
      last: { total: 1190, form: 7 },
      lastAt: "2026-12-11",
      taken: [11, 15, 7],
      weak: [weak(A.id)],
    }),
    student({
      last: { total: 1400, form: 15 },
      lastAt: "2026-12-01",
      taken: [11, 15],
      weak: [weak(C.id)],
    }),
  ];

  it("averages the latest exam over the students who finished it", () => {
    const g = groupOf(klass, forms);
    expect(g.lastForm).toBe(7);
    expect(g.finished).toBe(2);
    expect(g.average).toBe(1240);
  });

  it("ranks weak spots by how many students share them", () => {
    const g = groupOf(klass, forms);
    expect(g.weak[0]).toMatchObject({ id: A.id, students: 2 });
  });

  it("offers next the first exam nobody has started, and marks taken what everyone has", () => {
    const g = groupOf(klass, forms);
    expect(g.next).toBe(3);
    expect(g.taken).toEqual([11, 15]);
  });

  it("has nothing to say of an empty class", () => {
    expect(groupOf([], forms)).toMatchObject({
      lastForm: null,
      average: null,
      finished: 0,
      taken: [],
    });
  });
});

describe("the day work for the next session is due", () => {
  // 5 AM on Sunday in London, 11 PM on Saturday in Chicago
  const AT = "2027-01-03T05:00:00Z";
  const due = (zones: (string | null)[], now: string) =>
    dueForNext(AT, zones, Date.parse(now), "Europe/London");

  it("is that session's day for the student, and the tutor's when their clock isn't known", () => {
    expect(due(["America/Chicago"], "2027-01-01T18:00:00Z").day).toBe("2027-01-02");
    expect(due([null], "2027-01-01T18:00:00Z").day).toBe("2027-01-03");
    expect(due(["Europe/London", "America/Chicago"], "2027-01-01T18:00:00Z").day).toBe(
      "2027-01-02"
    );
  });

  it("is never the day it is given", () => {
    expect(due(["America/Chicago"], "2027-01-02T18:00:00Z")).toEqual({
      ...{ day: "2027-01-03", put: true },
    });
  });
});
