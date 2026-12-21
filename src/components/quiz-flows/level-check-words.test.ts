import { describe, expect, it } from "vitest";
import { costliest, goalLine, parentMessage } from "./level-check-words";

const skill = (skillId: string, right: number, total: number, to = 1) =>
  ({ skillId, label: skillId, from: 0, to, right, total }) as never;

describe("the level check's result", () => {
  it("says how far the estimate is from the goal", () => {
    expect(goalLine(1010, 1300)).toContain("290 points");
    expect(goalLine(1320, 1300)).toContain("already past your goal of 1300");
  });

  it("says nothing about a goal that was never given or is not a score", () => {
    expect(goalLine(1010, null)).toBeNull();
    expect(goalLine(1010, 90)).toBeNull();
    expect(goalLine(1010, 2000)).toBeNull();
  });

  it("names the most missed skills first and never one with nothing missed", () => {
    const got = costliest([skill("a", 1, 1), skill("b", 0, 2), skill("c", 0, 1), skill("d", 1, 3)]);
    expect(got.map((k) => k.skillId)).toEqual(["b", "d", "c"]);
  });

  it("writes the parent a message with the score and no name", () => {
    expect(parentMessage(1010)).toContain("my estimated score is 1010");
    expect(parentMessage(null)).not.toContain("score is");
  });
});
