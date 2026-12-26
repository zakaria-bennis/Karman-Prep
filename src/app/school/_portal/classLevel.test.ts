import { describe, expect, it } from "vitest";
import { classLevel } from "./classLevel";

describe("a class's level on a skill", () => {
  it("is the level most students are at", () => {
    expect(classLevel([1, 3, 0, 0])).toBe(1);
    expect(classLevel([0, 1, 1, 4])).toBe(3);
    expect(classLevel([0, 0, 1, 1, 2])).toBe(4);
  });
  it("goes to the lower level on a tie, and to Not started with no students", () => {
    expect(classLevel([2, 0, 0, 2])).toBe(0);
    expect(classLevel([0, 2, 2, 0])).toBe(1);
    expect(classLevel([0, 0, 0, 0])).toBe(0);
  });
});
