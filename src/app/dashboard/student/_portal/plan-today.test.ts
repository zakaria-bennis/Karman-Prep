import { describe, expect, it } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { knownFrom, nextPlanDay } from "./plan-today";

// Monday, December 21, 2026
const now = new Date(2026, 11, 21, 15, 0);
const none = {};

describe("nextPlanDay", () => {
  it("is null for a student with no plan", () => {
    expect(nextPlanDay({ choice: null, facts: none, testDate: null, now })).toBeNull();
  });
  it("gives today's work when today is a study day", () => {
    const next = nextPlanDay({
      choice: { hours: 5, days: [1, 2, 3, 4, 6] },
      facts: none,
      testDate: null,
      now,
    });
    expect(next?.today).toBe(true);
    expect(next?.when).toBe("Today");
    expect(next?.day.day).toBe("2026-12-21");
    expect(next?.day.skills.length).toBeGreaterThan(0);
  });
  it("names the next study day when today is a rest day", () => {
    const next = nextPlanDay({
      choice: { hours: 5, days: [3, 6] },
      facts: none,
      testDate: null,
      now,
    });
    expect(next?.today).toBe(false);
    expect(next?.when).toBe("Wednesday");
  });
  it("takes a skill being learned first, and leaves out a Proficient one", () => {
    const learning = SKILLS72[40];
    const done = SKILLS72[0];
    const facts = {
      [learning.name]: { level: 1, questions: 10 },
      [done.name]: { level: 3, questions: 10 },
    };
    const next = nextPlanDay({
      choice: { hours: 5, days: [1, 2, 3, 4, 6] },
      facts,
      testDate: null,
      now,
    });
    expect(next?.day.skills[0].id).toBe(learning.id);
    expect(knownFrom(facts).find((k) => k.id === done.id)?.level).toBe(3);
  });
});
