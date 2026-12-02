import { describe, expect, it } from "vitest";
import { tuckedIn } from "./More";
import { COHORT_HOURS_MENU, PLANS, SCHOOL_MENU, menuOf } from "./plans";

describe("the portal's menus", () => {
  it("keeps the Practice menu for a Practice student with no school", () => {
    expect(menuOf("practice")).toBe(PLANS.practice);
    expect(menuOf("practice", false).rail).not.toContain("homework");
  });

  it("gives a Practice student in a school class a Homework tab", () => {
    const menu = menuOf("practice", true);
    expect(menu).toBe(SCHOOL_MENU);
    expect(menu.bar).toContain("homework");
    expect(menu.rail).toContain("homework");
    expect(menu.bar).toHaveLength(5);
    // the Library stays the middle of the five
    expect(menu.bar[2]).toBe("library");
    // everything the Practice menu has is still there
    for (const p of PLANS.practice.rail) expect(menu.rail).toContain(p);
    expect(tuckedIn(menu)).toEqual(["rewards"]);
  });

  it("leaves the taught plans as they are", () => {
    expect(menuOf("cohort", true)).toBe(PLANS.cohort);
    expect(menuOf("private", true)).toBe(PLANS.private);
  });

  it("gives a Cohort student with Private hours the class menu plus the Schedule", () => {
    const menu = menuOf("cohort", false, true);
    expect(menu).toBe(COHORT_HOURS_MENU);
    // the class's phone bar and landing page are unchanged; the Schedule opens from More
    expect(menu.bar).toEqual(PLANS.cohort.bar);
    expect(menu.home).toBe(PLANS.cohort.home);
    expect(menu.rail).toContain("schedule");
    for (const p of PLANS.cohort.rail) expect(menu.rail).toContain(p);
    expect(tuckedIn(menu)).toContain("schedule");
    // hours change nothing for the other menus
    expect(menuOf("private", false, true)).toBe(PLANS.private);
    expect(menuOf("practice", false, true)).toBe(PLANS.practice);
  });
});
