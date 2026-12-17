import { describe, expect, it } from "vitest";
import { tuckedIn } from "./More";
import { PLANS, SCHOOL_MENU, menuOf } from "./plans";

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
});
