import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENDED_SKILLS, SKILLS72, currentSkillId, endedInto, isSkill72Id, skill72 } from "./ids72";

describe("the skill list", () => {
  const ids = SKILLS72.map((s) => s.id);

  it("has one of each id and each name, all well formed", () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(SKILLS72.map((s) => s.name)).size).toBe(ids.length);
    for (const s of SKILLS72) {
      expect(s.id).toMatch(/^(rw|m)-[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(s.id.startsWith("m-")).toBe(s.section === "Math");
      expect(s.tests).toMatch(/\.$/);
    }
    expect(skill72("m-circles")?.name).toBe("Circles and radians");
    expect(isSkill72Id("m-nope")).toBe(false);
  });

  it("keeps a domain's skills together, eight domains in all", () => {
    const runs = SKILLS72.map((s) => s.domain).filter((d, i, all) => d !== all[i - 1]);
    expect(runs).toHaveLength(8);
    expect(new Set(runs).size).toBe(8);
  });

  it("reads an ended skill as the one that took it in, everywhere an id is read", () => {
    expect(Object.keys(ENDED_SKILLS)).toHaveLength(5);
    for (const [old, into] of Object.entries(ENDED_SKILLS)) {
      expect(ids).not.toContain(old);
      expect(ids).toContain(into);
      expect(currentSkillId(old)).toBe(into);
      expect(skill72(old)?.id).toBe(into);
      expect(isSkill72Id(old)).toBe(true);
      expect(endedInto(into)).toContain(old);
      // never across sections: a Math answer stays Math
      expect(into.split("-")[0]).toBe(old.split("-")[0]);
    }
    expect(currentSkillId("m-percentages")).toBe("m-percentages");
    expect(currentSkillId("m-nope")).toBe("m-nope");
  });

  it("is the list the database accepts, with the ended ones", () => {
    const sql = readFileSync("supabase/migrations/20261225200000_skills_79.sql", "utf8");
    const accepted = [...sql.matchAll(/^ {2}'([a-z0-9-]+)'/gm)].map((m) => m[1]);
    expect(accepted.sort()).toEqual([...ids, ...Object.keys(ENDED_SKILLS)].sort());
  });

  it("types its number nowhere: the site reads it from the list", () => {
    // the few places that say a number of skills to a person
    for (const file of [
      "src/lib/marketing/offer.ts",
      "src/components/quiz-flows/LevelCheckPlan.tsx",
      "src/components/quiz-flows/SkillWindows.tsx",
      "src/app/dashboard/student/_portal/rewardsData.ts",
      "src/app/dashboard/student/_portal/progressData.ts",
      "src/app/dashboard/parent/_portal/Home.tsx",
      "src/app/school/report/[classId]/page.tsx",
      "src/app/admin/bank/page.tsx",
    ]) {
      const text = readFileSync(file, "utf8");
      expect(text, file).toContain("SKILLS72.length");
      expect(text, file).not.toMatch(new RegExp(`\\b(72|${ids.length}) (SAT )?skills`));
    }
  });
});
