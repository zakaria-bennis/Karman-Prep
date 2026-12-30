import { describe, expect, it } from "vitest";
import { tuckedIn } from "./More";
import { PLANS, GIVEN_WORK_MENU, TODAY_MENU, labelOf, menuOf } from "./plans";

describe("the portal's menus", () => {
  it("keeps the Practice menu for a Practice student nobody sets work for", () => {
    expect(menuOf("practice")).toBe(PLANS.practice);
    expect(menuOf("practice", false).rail).not.toContain("homework");
  });

  it("gives a Practice student in a school class or on a tutor's roster a Homework tab", () => {
    const menu = menuOf("practice", true);
    expect(menu).toBe(GIVEN_WORK_MENU);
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
    // a school student has a plan of their own too (founder, 2026-12-30): Today, with the homework in it
    expect(menuOf("practice", true, true)).toBe(TODAY_MENU);
  });

  it("gives a student placed in a class its Homework and Chat, and keeps all they had", () => {
    for (const [given, today] of [
      [false, false],
      [false, true],
      // a school seat or a tutor's code beside the class
      [true, false],
    ]) {
      const menu = menuOf("practice", given, today, true);
      expect(menu.rail).toEqual(expect.arrayContaining(["homework", "chat"]));
      expect(menu.bar).toEqual(expect.arrayContaining(["homework", "chat"]));
      expect(menu.bar).toHaveLength(5);
      for (const p of PLANS.practice.rail) expect(menu.rail).toContain(p);
      expect(menu.rail).not.toContain("schedule");
      expect(labelOf("homework", menu)).toBe("Homework");
    }
    // nobody else on Free or Pro has Chat
    for (const menu of [
      menuOf("practice"),
      menuOf("practice", true),
      menuOf("practice", false, true),
    ])
      expect(menu.rail).not.toContain("chat");
  });

  it("gives a student who only writes to a class's tutor Chat beside their own menu", () => {
    const menu = menuOf("practice", false, true, false, true);
    expect(menu).toMatchObject({ home: "homework", today: true, bar: TODAY_MENU.bar });
    expect(menu.rail.filter((p) => p !== "chat")).toEqual(TODAY_MENU.rail);
    expect(tuckedIn(menu)).toContain("chat");
    expect(menuOf("private", false, false, false, true)).toBe(PLANS.private);
  });

  it("gives an outside tutor's student Homework, first as on the taught plans, and lands them there with work due", () => {
    const [due, none] = [true, false].map((x) =>
      menuOf("practice", false, false, false, false, { due: x })
    );
    expect(due.home).toBe("homework");
    expect(none.home).toBe(PLANS.practice.home);
    for (const menu of [due, none]) {
      expect(menu.bar[0]).toBe(PLANS.cohort.bar[0]);
      expect(menu.rail[0]).toBe(PLANS.cohort.rail[0]);
      expect(menu.bar).toHaveLength(5);
      for (const p of PLANS.practice.rail) expect(menu.rail).toContain(p);
      expect(tuckedIn(menu)).toEqual(["rewards"]);
      expect(labelOf("homework", menu)).toBe("Homework");
    }
    // a taught plan, a class and a school seat keep their own menus
    expect(menuOf("cohort", false, false, false, false, { due: true })).toBe(PLANS.cohort);
    expect(menuOf("practice", false, false, true, false, { due: true })).toBe(PLANS.cohort);
    expect(menuOf("practice", true, false, false, false, { due: true })).toBe(GIVEN_WORK_MENU);
  });

  it("leaves the taught plans as they are", () => {
    expect(menuOf("private", false, false, true)).toBe(PLANS.private);
    expect(menuOf("cohort", true)).toBe(PLANS.cohort);
    expect(menuOf("private", true)).toBe(PLANS.private);
  });
});
