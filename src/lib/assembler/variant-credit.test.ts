import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 375 M2: a generated variant's answers count where its real question is filed, the same place it
 * was served from: its sub-skill level, its 72-skill result and its Mistake Log filing. Invented
 * questions; real question ids come from the stored sub-skill map, no question text.
 */
const m = vi.hoisted(() => ({
  variants: [] as { id: string; origin: string; generator: unknown }[],
  reads: 0,
  tags: [] as { question_id: string; skill_id: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const state: { ids?: string[] } = {};
      const q = {
        select: () => q,
        filter: () => q,
        eq: () => q,
        in: (_c: string, ids: string[]) => ((state.ids = ids), q),
        then: (ok: (r: unknown) => unknown) => {
          if (table === "quiz_questions") m.reads++;
          const data =
            table === "quiz_questions"
              ? m.variants.filter((v) => state.ids?.includes(v.id))
              : table === "question_skills72"
                ? m.tags.filter((t) => state.ids?.includes(t.question_id))
                : [];
          return Promise.resolve({ data, error: null }).then(ok);
        },
      };
      return q;
    },
  }),
}));

import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "@/lib/subskills/taxonomy";
import { subSkillOfQuestion } from "@/lib/subskills/map";
import { SKILLS72 } from "@/lib/skills/ids72";
import { skills72Of } from "@/lib/play/server/pool72";
import { forgetVariantSources, primeVariantSources, sourceIdOf } from "./variant-source";

/** A real question filed in a sub-skill that is not its skill's catch-all. */
function filedReal() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const skillId = getSubSkill(sub)?.skillId;
    if (!list || !skillId || fallbackSubSkill(skillId) === sub) continue;
    const prefix = list.split(" ")[0];
    return { id: `${prefix}${"0".repeat(36 - prefix.length)}`, sub, skillId };
  }
  throw new Error("no filed question in the map");
}
const VARIANT = "ffffffff-0000-4000-8000-000000000001";

beforeEach(() => {
  forgetVariantSources();
  m.reads = 0;
  m.tags = [];
});

describe("a variant's answers count where its real question is filed", () => {
  it("its sub-skill level: X's, not the catch-all, once primed", async () => {
    const real = filedReal();
    m.variants = [
      {
        id: VARIANT,
        origin: "generated",
        generator: { checks: { source_id: real.id, variant_family: `vf:${real.id}` } },
      },
    ];
    expect(subSkillOfQuestion(VARIANT, real.skillId)).toBe(fallbackSubSkill(real.skillId));
    await primeVariantSources([VARIANT, real.id]);
    expect(sourceIdOf(VARIANT)).toBe(real.id);
    expect(sourceIdOf(real.id)).toBe(real.id);
    expect(subSkillOfQuestion(VARIANT, real.skillId)).toBe(real.sub);
  });

  it("reads each question once: answers are kept", async () => {
    m.variants = [];
    await primeVariantSources(["a", "b"]);
    await primeVariantSources(["a", "b", "c"]);
    expect(m.reads).toBe(2);
    await primeVariantSources(["a", "c"]);
    expect(m.reads).toBe(2);
  });

  it("its 72-skill result (and Mistake Log filing): its real question's tag, not its own", async () => {
    const real = filedReal();
    const [home, other] = [SKILLS72[0].id, SKILLS72[1].id];
    m.variants = [
      {
        id: VARIANT,
        origin: "generated",
        generator: { checks: { source_id: real.id, variant_family: `vf:${real.id}` } },
      },
    ];
    m.tags = [
      { question_id: real.id, skill_id: home },
      { question_id: VARIANT, skill_id: other },
    ];
    const filed = await skills72Of([
      { questionId: VARIANT, catalogSkillId: real.skillId },
      { questionId: real.id, catalogSkillId: real.skillId },
    ]);
    expect(filed.get(VARIANT)?.id).toBe(home);
    expect(filed.get(real.id)?.id).toBe(home);
  });

  it("a real question, or a read that fails, credits by its own id", async () => {
    const real = filedReal();
    m.variants = [];
    await primeVariantSources([real.id]);
    expect(subSkillOfQuestion(real.id, real.skillId)).toBe(real.sub);
    expect(sourceIdOf("never-read")).toBe("never-read");
  });
});
