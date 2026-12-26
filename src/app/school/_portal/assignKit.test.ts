import { describe, expect, it } from "vitest";
import { levelOf, skillPlaces, stillLearning, type DomainList } from "./assignKit";

const domains: DomainList[] = [
  { id: "a", label: "A", math: false, skills: [{ id: "s1", name: "One" }] },
  {
    id: "b",
    label: "B",
    math: true,
    skills: [
      { id: "s2", name: "Two" },
      { id: "s3", name: "Three" },
    ],
  },
];
const student = (seatId: string, levels: string) => ({ seatId, name: seatId, levels });

describe("what the Assign sheet works out", () => {
  const places = skillPlaces(domains);
  const three = [student("x", "013"), student("y", "123"), student("z", "300")];

  it("finds a skill's place among every student's levels", () => {
    expect([...places.entries()]).toEqual([
      ["s1", 0],
      ["s2", 1],
      ["s3", 2],
    ]);
  });

  it("picks the students still learning a skill: Not started or Learning", () => {
    expect(stillLearning(three, places.get("s2")).map((s) => s.seatId)).toEqual(["x", "z"]);
    expect(stillLearning(three, places.get("s3")).map((s) => s.seatId)).toEqual(["z"]);
    expect(stillLearning(three, undefined)).toEqual([]);
  });

  it("shows the level most of them are at", () => {
    expect(levelOf(three, 2)).toBe(3);
    // a tie goes to the lower level
    expect(levelOf(three, 0)).toBe(0);
    expect(levelOf([], 0)).toBe(0);
  });
});
