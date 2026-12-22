import { describe, expect, it } from "vitest";
import { tuckedIn } from "./More";
import { PLANS, SCHOOL_MENU, TODAY_MENU, labelOf, menuOf } from "./plans";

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

  it("lands Pro and Free on Today, their study plan", () => {
    const menu = menuOf("practice", false, true);
    expect(menu).toBe(TODAY_MENU);
    expect(menu.home).toBe("homework");
    expect(menu.bar).toHaveLength(5);
    for (const p of PLANS.practice.rail) expect(menu.rail).toContain(p);
    expect(labelOf("homework", menu)).toBe("Today");
    expect(labelOf("homework", PLANS.cohort)).toBe("Homework");
    // a school seat keeps its teachers' Homework
    expect(menuOf("practice", true, true)).toBe(SCHOOL_MENU);
  });

  it("leaves the taught plans as they are", () => {
    expect(menuOf("cohort", true)).toBe(PLANS.cohort);
    expect(menuOf("private", true)).toBe(PLANS.private);
  });
});
