// What a tutor is told about a student, on made-up students whose one hidden problem is known.
import { describe, expect, it } from "vitest";
import { madeUp } from "@/lib/student-profile/made-up";
import { classFindings, findingsOf, homeworkFrom, names, type SkillFinding } from "./findings";

const of = (hidden: Parameters<typeof madeUp>[0], seed = 4) =>
  findingsOf({ first: "Theo", answers: madeUp(hidden, seed), levels: {} });

const skill = (over: Partial<SkillFinding>): SkillFinding => ({
  id: "rw-main-idea",
  name: "Central ideas",
  section: "Reading and Writing",
  level: 1,
  reading: "gap",
  says: "",
  todo: "",
  missed: 3,
  of: 5,
  ...over,
});

describe("findings", () => {
  it("names a habit with the student's own numbers and one thing to do", () => {
    const guess = of("guesses").habits.find((h) => h.id === "guesses");
    expect(guess?.says).toMatch(/^\d+ of the last \d+ answers look like guesses\.$/);
    expect(guess?.todo).toBeTruthy();
    const change = of("changes-hurt").habits.find((h) => h.id === "changes-hurt");
    expect(change?.pairs[0].value).toBe(1);
    expect(change?.pairs[1].value).toBeLessThan(1);
  });

  it("says nothing about habits from a handful of answers", () => {
    const f = findingsOf({ first: "Theo", answers: madeUp("guesses", 4).slice(0, 20), levels: {} });
    expect(f.habits).toEqual([]);
    expect(f.answers).toBe(20);
  });

  it("is empty for a student who has not started", () => {
    expect(findingsOf({ first: "Jonah", answers: [], levels: {} })).toEqual({
      teach: [],
      habits: [],
      answers: 0,
    });
  });

  it("offers skills with a reason and never more than eight", () => {
    const { teach } = of("none");
    expect(teach.length).toBeGreaterThan(0);
    expect(teach.length).toBeLessThanOrEqual(8);
    for (const t of teach) {
      expect(t.says && t.todo).toBeTruthy();
      expect(t.missed).toBeLessThanOrEqual(t.of);
    }
  });

  it("never writes an em dash or accuses", () => {
    for (const h of ["guesses", "slips", "fades", "timed-gap", "blanks", "runs-out"] as const)
      for (const f of of(h).habits) {
        expect(f.says + f.todo).not.toMatch(/\u2014|cheat/i);
      }
  });
});

describe("homework from the findings", () => {
  it("skips what is already set and what practice does not mend", () => {
    const teach = [
      skill({ name: "A", reading: "slips" }),
      skill({ name: "B" }),
      skill({ name: "C", reading: "guessing" }),
      skill({ name: "D", reading: "ceiling" }),
    ];
    expect(homeworkFrom({ teach }, ["B"]).map((s) => s.name)).toEqual(["C", "D"]);
  });
});

describe("a class", () => {
  it("puts the skill most students miss first, and names them", () => {
    const got = classFindings([
      { first: "Ada", teach: [skill({ id: "x", name: "X" }), skill({ id: "y", name: "Y" })] },
      { first: "Sam", teach: [skill({ id: "y", name: "Y" })] },
    ]);
    expect(got.map((g) => [g.name, g.who])).toEqual([
      ["Y", ["Ada", "Sam"]],
      ["X", ["Ada"]],
    ]);
  });

  it("says names the way a person does", () => {
    expect(names(["Ada"])).toBe("Ada");
    expect(names(["Ada", "Sam"])).toBe("Ada and Sam");
    expect(names(["Ada", "Sam", "Nina"])).toBe("Ada, Sam and Nina");
    expect(names(["Ada", "Sam", "Nina", "Luca", "Jo"])).toBe("Ada, Sam and 3 more");
  });
});
