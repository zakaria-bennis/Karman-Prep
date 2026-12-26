// What is kept about a student, when it counts, and when it is over.
import { describe, expect, it } from "vitest";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import {
  cleanNote,
  knownAs,
  mended,
  notedSkills,
  openNotes,
  AT_STEP,
  sameNote,
  tellTutor,
  weightOf,
  type StudentNote,
} from "./notes";

const CIRCLES = "m-circle-equations";
const note = (over: Partial<StudentNote> = {}): StudentNote => ({
  id: "1",
  skillId: CIRCLES,
  kind: "mix-up",
  note: "uses the diameter where the radius is needed",
  source: "ask",
  times: 1,
  lastOn: "2027-01-10",
  ...over,
});
const answer = (day: string, ok: boolean, skillId = CIRCLES): PlanAnswer => ({
  skillId,
  day,
  ok,
  difficulty: 4,
  seconds: 60,
  expected: 60,
});

describe("what is kept", () => {
  it("is one plain line about the skill", () => {
    expect(cleanNote('"The student uses the diameter where the radius is needed."')).toBe(
      "uses the diameter where the radius is needed"
    );
  });
  it("is never about the person, and never names them", () => {
    for (const no of [
      "gets anxious when the clock is running",
      "mother says they rush on hard ones",
      "write to maya@example.com about circles",
      "call 5125550100 about the radius",
      "short",
      "x".repeat(141),
    ])
      expect(cleanNote(no)).toBeNull();
    expect(cleanNote("Maya squares the radius twice", ["Maya", "Chen"])).toBeNull();
  });
  it("knows a mix-up said another way, and one skill taught twice", () => {
    expect(
      sameNote("uses the diameter where the radius is needed", "uses diameter in place of radius")
    ).toBe(true);
    expect(sameNote("uses the diameter for the radius", "forgets to square the radius")).toBe(
      false
    );
    // two steps of a solution share most of their words and are still two mistakes
    const [add, divide] = ["Add 6 to both sides.", "Divide both sides by 4."].map(
      (s) => AT_STEP + s
    );
    expect([sameNote(add, divide), sameNote(add, add)]).toEqual([false, true]);
    const taught = note({ kind: "taught", note: "completing the square" });
    expect(knownAs([taught], { ...taught, note: "reading the center" })).toBe(taught);
    expect(knownAs([taught], note())).toBeUndefined();
  });
});

describe("when it is over", () => {
  it("takes three right on later days, not the same day", () => {
    const right = (day: string) => answer(day, true);
    expect(mended(note(), [right("2027-01-10"), right("2027-01-10"), right("2027-01-10")])).toBe(
      false
    );
    const later = [right("2027-01-12"), right("2027-01-12"), right("2027-01-14")];
    expect(mended(note(), later)).toBe(true);
    expect(mended(note(), [...later, answer("2027-01-15", false)])).toBe(false);
    expect(
      mended(
        note(),
        later.map((a) => ({ ...a, skillId: "m-circles" }))
      )
    ).toBe(false);
  });
  it("fades after the weeks the plan reads, and a lesson taught is not a mix-up", () => {
    expect(openNotes([note()], [], "2027-01-20")).toHaveLength(1);
    expect(openNotes([note()], [], "2027-03-20")).toHaveLength(0);
    expect(openNotes([note({ kind: "taught" })], [], "2027-01-20")).toHaveLength(0);
  });
});

describe("what it changes", () => {
  it("brings a skill forward, more when it keeps coming back", () => {
    expect(weightOf(CIRCLES, [])).toBe(1);
    expect(weightOf(CIRCLES, [note()])).toBe(1.25);
    expect(weightOf(CIRCLES, [note({ times: 3 })])).toBe(1.5);
    expect(weightOf("m-circles", [note({ times: 3 })])).toBe(1);
  });
  it("puts what came back most first", () => {
    const often = note({ id: "2", skillId: "m-circles", times: 3 });
    expect(notedSkills([note(), often])).toEqual(["m-circles", CIRCLES]);
  });
  it("tells the tutor about this skill, and only what keeps coming back on others", () => {
    const other = note({ id: "2", skillId: "rw-main-idea", note: "picks a detail over the point" });
    expect(tellTutor([note(), other], CIRCLES)).toBe(
      "On this skill: uses the diameter where the radius is needed"
    );
    expect(tellTutor([{ ...other, times: 2 }], CIRCLES)).toContain("picks a detail");
    expect(tellTutor([other], CIRCLES)).toBeNull();
  });
});
