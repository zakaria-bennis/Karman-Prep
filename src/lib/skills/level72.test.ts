import { describe, expect, it } from "vitest";
import { BRIDGE, bridgedLevel } from "@/lib/portal/skill-bridge";
import { levels72 } from "@/lib/school/skills72";
import { ENDED_SKILLS, SKILLS72 } from "./ids72";
import { level72 } from "./level72";

// one skill and a sub-skill the bridge reads for it
const skill = SKILLS72.find((s) => (BRIDGE[s.id] ?? []).length > 0)!;
const sub = BRIDGE[skill.id][0];

describe("a Library skill's level, the one rule every screen reads (data audit, 2026-12-04)", () => {
  it("reads the saved level first", () => {
    const answers = new Map([[sub, 4 as const]]);
    expect(level72(skill.id, new Map([[skill.id, 1]]), answers)).toBe(1);
    expect(level72(skill.id, new Map([[skill.id, { level: 2 }]]), answers)).toBe(2);
    // a stored value out of range is held to the levels there are
    expect(level72(skill.id, new Map([[skill.id, 7]]), answers)).toBe(4);
  });

  it("with none saved, reads the bridge from the sub-skill levels", () => {
    const answers = new Map([[sub, 4 as const]]);
    expect(level72(skill.id, new Map(), answers)).toBe(bridgedLevel(skill.id, answers));
    expect(level72(skill.id, new Map(), new Map())).toBe(0);
  });

  it("the school roster reads the same level as the student's portal", () => {
    const answers = new Map([[sub, 4 as const]]);
    const saved = new Map([[skill.id, 1]]);
    const school = levels72(answers, saved)
      .flatMap((d) => d.skills)
      .find((k) => k.id === skill.id);
    expect(school?.level).toBe(level72(skill.id, saved, answers));
  });

  it("keeps the level a student had on a skill that ended, whichever of the two is higher", () => {
    for (const [old, into] of Object.entries(ENDED_SKILLS)) {
      const level = (saved: [string, number][]) => level72(into, new Map(saved), new Map());
      expect(level([[old, 3]]), old).toBe(3);
      expect(
        level([
          [old, 3],
          [into, 1],
        ]),
        old
      ).toBe(3);
      expect(
        level([
          [old, 1],
          [into, 2],
        ]),
        old
      ).toBe(2);
      // asked by the old id, the answer is the same
      expect(level72(old, new Map([[old, 2]]), new Map())).toBe(2);
    }
  });
});
