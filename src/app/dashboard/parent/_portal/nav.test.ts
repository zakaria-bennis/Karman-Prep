import { describe, expect, it } from "vitest";
import { railOf } from "./nav";

const TEN = { total: 10, used: 0, booked: 0, left: 10 };

const child = (isPrivate: boolean, hours: typeof TEN | null) => ({
  guaranteed: true,
  private: isPrivate,
  hours,
  tutor: "Tutor",
  notes: [],
  daily: true,
});

describe("the parent portal's menu", () => {
  it("gives a Cohort family no Schedule without hours", () => {
    expect(railOf(child(false, null))).not.toContain("schedule");
  });

  it("gives a Cohort family the Schedule once the student holds Private hours", () => {
    const rail = railOf(child(false, TEN));
    expect(rail).toContain("schedule");
    // the class's own pages stay
    expect(rail).toEqual(expect.arrayContaining(["guarantee", "chat"]));
  });

  it("gives a Private family the Schedule", () => {
    expect(railOf(child(true, TEN))).toContain("schedule");
  });
});
