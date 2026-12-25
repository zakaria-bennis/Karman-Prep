import { describe, expect, it } from "vitest";
import { SECTIONS, SKILLS } from "@/app/dashboard/student/_portal/skills72";
import { BRIDGE, bridgedLevel } from "@/lib/portal/skill-bridge";
import { levels72 } from "@/lib/school/skills72";
import { SKILLS72 } from "./ids72";
import { level72 } from "./level72";

// one skill and a sub-skill the bridge reads for it
const skill = SKILLS72.find((s) => (BRIDGE[s.name] ?? []).length > 0)!;
const sub = BRIDGE[skill.name][0];

describe("a 72-skill's level, the one rule every screen reads (data audit, 2026-12-04)", () => {
  it("reads the saved level first", () => {
    const answers = new Map([[sub, 4 as const]]);
    expect(level72(skill.id, new Map([[skill.id, 1]]), answers)).toBe(1);
    expect(level72(skill.id, new Map([[skill.id, { level: 2 }]]), answers)).toBe(2);
    // a stored value out of range is held to the four levels
    expect(level72(skill.id, new Map([[skill.id, 7]]), answers)).toBe(3);
  });

  it("with none saved, reads the bridge from the sub-skill levels", () => {
    const answers = new Map([[sub, 4 as const]]);
    expect(level72(skill.id, new Map(), answers)).toBe(bridgedLevel(skill.name, answers));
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

  it("every skill the Library lists has an id, so none falls back to Not started", () => {
    const names = SECTIONS.flatMap((s) => SKILLS[s].flatMap((d) => d.skills.map((k) => k.name)));
    const known = new Set(SKILLS72.map((s) => s.name));
    expect(names).toHaveLength(SKILLS72.length);
    expect(names.filter((n) => !known.has(n))).toEqual([]);
  });
});
