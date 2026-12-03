import { describe, expect, it, vi } from "vitest";

/**
 * 376: the Daily 10's mastery estimate counts a variant's answers for its real question's catalog
 * skill, even when the variant is stored under another one, from the origin joined on its one read.
 * Invented rows; the real question's id comes from the stored sub-skill map.
 */
const m = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  levels: new Map<string, unknown>(),
  reads: [] as { table: string; select: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q = {
        select: (cols: string) => (m.reads.push({ table, select: cols }), q),
        eq: () => q,
        order: () => q,
        limit: () => q,
        then: (ok: (r: unknown) => unknown) =>
          Promise.resolve({ data: m.rows, error: null }).then(ok),
      };
      return q;
    },
  }),
}));
vi.mock("@/lib/levels/server", () => ({ loadStoredLevels: async () => m.levels }));
vi.mock("./run-store", () => ({ answeredInRuns: async () => new Map([["any", 1]]) }));

import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "@/lib/subskills/taxonomy";
import { masteryBySkill } from "./mastery-by-skill";
import { QUESTION_ORIGIN } from "./variant-source";

function filedReal() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const skillId = getSubSkill(sub)?.skillId;
    if (!list || !skillId || fallbackSubSkill(skillId) === sub) continue;
    return { id: `${list.split(" ")[0]}-4000-8000-000000000000`, sub, skillId };
  }
  throw new Error("no filed question in the map");
}

describe("mastery by skill", () => {
  it("credits a variant stored under another catalog skill to its real question's skill", async () => {
    const real = filedReal();
    const own = Object.keys(map.subSkills)
      .map((s) => getSubSkill(s)?.skillId)
      .find((id) => id && id !== real.skillId)!;
    // the student has levels in both skills, so either could be estimated
    m.levels = new Map([
      [real.sub, {}],
      [fallbackSubSkill(own), {}],
    ]);
    m.rows = Array.from({ length: 6 }, (_, i) => ({
      question_id: `ffffffff-0000-4000-8000-00000000000${i}`,
      skill_id: own,
      difficulty: 3,
      is_correct: true,
      answered_at: "2026-12-02T10:00:00Z",
      quiz_questions: {
        origin: "generated",
        checks: { source_id: real.id, variant_family: `vf:${real.id}` },
      },
    }));
    const out = await masteryBySkill("dev_seed_invented", new Date("2026-12-03T10:00:00Z"));
    expect([...out.keys()]).toEqual([real.skillId]);
    // one read, the one it always made, carrying the origin join
    expect(m.reads).toHaveLength(1);
    expect(m.reads[0].select).toContain(QUESTION_ORIGIN);
  });
});
