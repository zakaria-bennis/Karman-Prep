// What a tutor is told about a student, on made-up students whose one hidden problem is known.
import { describe, expect, it } from "vitest";
import { madeUp } from "@/lib/student-profile/made-up";
import { classFindings, findingsOf, homeworkFrom, type SkillFinding } from "./findings";
import { names } from "./names";

const of = (hidden: Parameters<typeof madeUp>[0], seed = 4) =>
  findingsOf({ answers: madeUp(hidden, seed), levels: {} });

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
  it("names the habit that costs the most", () => {
    expect(of("guesses").habit).toBe("guesses");
    expect(of("changes-hurt").habit).toBe("changes-hurt");
  });

  it("names no habit from a handful of answers", () => {
    const f = findingsOf({ answers: madeUp("guesses", 4).slice(0, 20), levels: {} });
    expect(f.habit).toBeNull();
    expect(f.answers).toBe(20);
  });

  it("is empty for a student who has not started", () => {
    expect(findingsOf({ answers: [], levels: {} })).toEqual({
      teach: [],
      habit: null,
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

describe("what was noticed under a question or in a session", () => {
  const noted = {
    id: "1",
    skillId: "m-circle-equations",
    kind: "mix-up" as const,
    note: "uses the diameter where the radius is needed",
    source: "session" as const,
    times: 1,
    lastOn: "2027-01-10",
  };
  const of = (notes: (typeof noted)[]) =>
    findingsOf({ answers: [], levels: {}, notes, today: "2027-01-12" }).teach;
  it("is the thing to teach, in its own words, even before any answers", () => {
    expect(of([noted])).toMatchObject([
      {
        id: noted.skillId,
        says: "Uses the diameter where the radius is needed",
        todo: "Go back over it together",
      },
    ]);
    expect(of([])).toEqual([]);
  });
  it("is gone once it is old", () => {
    expect(of([{ ...noted, lastOn: "2026-11-01" }])).toEqual([]);
  });
});
