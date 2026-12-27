import { describe, expect, it } from "vitest";
import type { StudentNote } from "@/lib/student-memory/notes";
import { heldSkills, mendedOf } from "./held";

const note = (skillId: string, over: Partial<StudentNote> = {}): StudentNote => ({
  id: skillId,
  skillId,
  kind: "mix-up",
  note: "a wrong idea",
  source: "session",
  times: 1,
  lastOn: "2027-01-10",
  ...over,
});
const a = (skill72: string | null, correct: boolean, trial = false) => ({
  skill72,
  correct,
  trial,
});
const [CIRCLES, IDEAS] = ["m-circle-equations", "rw-main-idea"];

describe("right this time", () => {
  it("is a noticed skill with every scored question right", () => {
    const answers = [a(CIRCLES, true), a(CIRCLES, true), a(IDEAS, true), a(IDEAS, false)];
    expect(heldSkills(answers, [note(CIRCLES), note(IDEAS)], null)).toEqual([
      { skillId: CIRCLES, name: "Circle equations", total: 2 },
    ]);
  });
  it("is nothing for a skill not noticed, not asked, only taught, or only on trial questions", () => {
    expect(heldSkills([a(CIRCLES, true)], [], null)).toEqual([]);
    expect(heldSkills([a(null, true)], [note(CIRCLES)], null)).toEqual([]);
    expect(heldSkills([a(CIRCLES, true)], [note(CIRCLES, { kind: "taught" })], null)).toEqual([]);
    expect(heldSkills([a(CIRCLES, true, true)], [note(CIRCLES)], null)).toEqual([]);
  });
  it("is not said again on the next exam", () => {
    expect(heldSkills([a(CIRCLES, true)], [note(CIRCLES)], "2027-01-20")).toEqual([]);
    expect(heldSkills([a(CIRCLES, true)], [note(CIRCLES)], "2027-01-05")).toHaveLength(1);
  });
  it("is told to a parent only when two questions or more show it", () => {
    const one = { skillId: IDEAS, name: "Main idea", total: 1 };
    const two = { skillId: CIRCLES, name: "Circle equations", total: 2 };
    expect(mendedOf([two, one])).toEqual({ name: "Circle equations", total: 2 });
    expect(mendedOf([one])).toBeUndefined();
    expect(mendedOf(undefined)).toBeUndefined();
  });
});
