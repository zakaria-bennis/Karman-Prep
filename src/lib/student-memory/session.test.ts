// A session's transcript: who is who, that nobody is named to the model, and whose note is whose.
import { describe, expect, it } from "vitest";
import { castOf, roomNotes, withoutNames, type Room } from "./session";

const one: Room = {
  tutor: { first: "Dana", last: "Reyes" },
  students: [{ userId: "u1", first: "Maya", last: "Chen" }],
};
const four: Room = {
  tutor: one.tutor,
  students: [
    { userId: "u1", first: "Maya", last: "Chen" },
    { userId: "u2", first: "Will", last: "Stone" },
    { userId: "u3", first: "Sam", last: "Ortiz" },
    { userId: "u4", first: "Sam", last: "Lee" },
  ],
};

describe("who is who", () => {
  it("knows people by the names Zoom shows", () => {
    const shown = ["Dana Reyes", "Maya's iPhone", "will stone", "Sam O", "Sam Lee"];
    const cast = castOf(shown, four);
    expect(shown.map((n) => cast.get(n))).toEqual(["Tutor", "S1", "S2", "Someone", "S4"]);
  });
  it("takes the one other person in a 1:1 session as the student, whatever they are called", () => {
    expect(castOf(["Dana Reyes", "ipad (2)"], one).get("ipad (2)")).toBe("S1");
    expect(castOf(["Dana Reyes", "ipad", "Laptop"], one).get("ipad")).toBe("Someone");
  });
  it("tells a student from a tutor with the same first name", () => {
    const same: Room = { ...one, students: [{ userId: "u1", first: "Dana", last: "Kim" }] };
    const cast = castOf(["Dana Reyes", "Dana Kim"], same);
    expect([cast.get("Dana Reyes"), cast.get("Dana Kim")]).toEqual(["Tutor", "S1"]);
  });
});

describe("what the model reads", () => {
  it("names nobody, and holds no address, number or link", () => {
    const kept = [
      "[0:00:01] Dana Reyes: Hi Maya, will you mark number 4?",
      "[0:00:09] Maya Chen: Sure, Dana. My mail is maya.chen@example.com, or 512-555-0100.",
      "[0:00:20] Dana Reyes: See https://example.com/x. Maya's radius is 6, so Chen, square it.",
    ].join("\n");
    const text = withoutNames(kept, one);
    expect(text).not.toMatch(/maya|chen|dana|reyes|example\.com|555/i);
    expect(text).toContain("Tutor: Hi S1, will you mark number 4?");
    expect(text).toContain("S1's radius is 6");
  });
  it("leaves the word alone when it is not a name", () => {
    const text = withoutNames("Dana Reyes: Will, you will need the radius.", four);
    expect(text).toBe("Tutor: S2, you will need the radius.");
  });
});

describe("whose note is whose", () => {
  const n = (who: string, over = {}) => ({
    who,
    skill: "m-circle-equations",
    kind: "mix-up" as const,
    note: "uses the diameter where the radius is needed",
    ...over,
  });
  it("goes to the student it is about, and a class taught goes to all", () => {
    const all = n("all", { kind: "taught", note: "completing the square for the center" });
    const out = roomNotes({ notes: [n("S2"), all] }, four);
    expect(out.map((x) => x.userId)).toEqual(["u2", "u1", "u2", "u3", "u4"]);
  });
  it("drops one for nobody, on no skill of ours, or about the person", () => {
    const out = roomNotes(
      {
        notes: [
          n("Someone"),
          n("S9"),
          n("all"),
          n("S1", { skill: "m-made-up" }),
          n("S1", { note: "is anxious about the circle questions" }),
          n("S1", { note: "Maya squares the radius twice over" }),
        ],
      },
      four
    );
    expect(out).toEqual([]);
  });
  it("keeps eight for a student at most", () => {
    expect(roomNotes({ notes: Array.from({ length: 20 }, () => n("S1")) }, one)).toHaveLength(8);
  });
});
