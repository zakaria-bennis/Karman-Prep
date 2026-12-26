import { describe, expect, it } from "vitest";
import { SKILLS72, skill72 } from "@/lib/skills/ids72";
import type { PlanAnswer } from "@/lib/student-profile/evidence";
import { readingOf as reading, tell } from "@/lib/student-profile/skill";
import { isStrong, skillsNow } from "./read";
import { ON_THE_SAT, UNDER } from "./skill-map";

const ID = "m-circles";
const readingOf = (answers: PlanAnswer[]) => reading(tell(answers));
const a = (ok: boolean, over: Partial<PlanAnswer> = {}): PlanAnswer => ({
  skillId: ID,
  day: "2026-12-22",
  difficulty: 3,
  ok,
  seconds: 60,
  expected: 60,
  ...over,
});
const many = (n: number, ok: boolean, over: Partial<PlanAnswer> = {}) =>
  Array.from({ length: n }, () => a(ok, over));

describe("why a skill is missed", () => {
  it("waits for enough answers, and lets one slip be a slip", () => {
    expect(readingOf([])).toBe("unknown");
    expect(readingOf(many(3, true))).toBe("unknown");
    expect(readingOf([a(false), ...many(7, true)])).toBe("fine");
  });
  it("tells the kinds of miss apart", () => {
    expect(readingOf([...many(4, false), ...many(2, true)])).toBe("gap");
    expect(readingOf([...many(3, false, { difficulty: 6 }), ...many(4, true)])).toBe("ceiling");
    expect(readingOf([...many(3, false, { seconds: 15 }), ...many(3, true)])).toBe("rushing");
    expect(readingOf([...many(2, false, { changed: true }), ...many(4, true)])).toBe("doubting");
    expect(readingOf([...many(3, false), ...many(9, true)])).toBe("forgot");
    expect(readingOf(many(6, true, { seconds: 120 }))).toBe("slow");
  });
});

describe("what a skill could still give", () => {
  const levels = {};
  const now = (answers: PlanAnswer[], cost?: Record<string, number>) =>
    skillsNow({ levels, answers, sets: [], cost });
  it("is more the more it is missed, and the more the SAT asks it", () => {
    expect(now(many(8, false))[ID].gain).toBeGreaterThan(now(many(8, true))[ID].gain * 2);
    const none = now([]);
    expect(none["rw-precise-word-choice"].gain).toBeGreaterThan(
      none["rw-transition-placement"].gain
    );
  });
  it("puts first the simpler skill that several weak ones lean on", () => {
    const miss = (id: string) => many(6, false).map((x) => ({ ...x, skillId: id }));
    // a ratio sits under both percentages and units
    const under = "m-ratios-and-proportions";
    const alone = now(miss(under))[under].gain;
    const leaned = now([
      ...miss(under),
      ...miss("m-percentages"),
      ...miss("m-units-and-conversions"),
    ])[under].gain;
    expect(leaned).toBeGreaterThan(alone * 1.4);
  });
  it("follows what the last exam cost", () => {
    expect(now([], { [ID]: 60 })[ID].gain).toBeGreaterThan(30);
  });
  it("counts the sets since a level was last gained", () => {
    const sets = [true, false, false].map((rose, i) => ({
      skillId: ID,
      day: `2026-12-1${i}`,
      rose,
    }));
    expect(skillsNow({ levels, answers: [], sets })[ID]).toMatchObject({
      flat: 2,
      lastSet: "2026-12-12",
    });
  });
});

it("calls a student strong by the section, or by a goal under 1350", () => {
  expect(isStrong(700, 1300, 1500)).toBe(true);
  expect(isStrong(690, 1490, 1500)).toBe(false);
  expect(isStrong(600, 1200, 1250)).toBe(true);
  expect(isStrong(600, 1190, 1250)).toBe(false);
  expect(isStrong(null, null, null)).toBe(false);
});

describe("the map of the skills", () => {
  it("names real skills of one section and never goes round in a circle", () => {
    const climb = (id: string, path: string[]): void => {
      expect(path).not.toContain(id);
      for (const u of UNDER[id] ?? []) {
        expect(skill72(u)?.section, u).toBe(skill72(id)?.section);
        climb(u, [...path, id]);
      }
    };
    for (const id of Object.keys(UNDER)) climb(id, []);
  });
  it("shares out a whole SAT", () => {
    const sum = (section: string) =>
      SKILLS72.filter((s) => s.section === section).reduce((n, s) => n + ON_THE_SAT[s.id], 0);
    expect(sum("Reading and Writing")).toBeCloseTo(54, 0);
    expect(sum("Math")).toBeCloseTo(44, 0);
    for (const s of SKILLS72) expect(ON_THE_SAT[s.id], s.id).toBeGreaterThan(0);
  });
});
