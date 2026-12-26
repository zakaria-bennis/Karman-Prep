import { describe, expect, it, vi } from "vitest";

/**
 * A generated variant is never in the sub-skill map or the Library skill tags its real question has, so
 * it is filed where its real question is: the family is never split between a sub-skill set and the
 * skill's catch-all, or between two Library skills of the bridge. Question ids come from the stored map;
 * no question text is read.
 */
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    // no Library skill tags anywhere: pool72 takes the bridge path
    const q = {
      select: () => q,
      eq: () => q,
      gte: () => q,
      lt: () => q,
      or: () => q,
      in: () => q,
      order: () => q,
      limit: () => q,
      then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok),
    };
    return { from: () => q };
  },
}));
const bank = vi.hoisted(() => ({ items: [] as Record<string, unknown>[] }));
vi.mock("@/lib/assembler/bank", () => ({
  // the one-read pool (public.catalog_pool_rows) finds nothing: the sample and reads behind it
  loadAdmittedGroups: async () => ({ items: [], snapshots: new Map(), groupOf: new Map() }),
  loadAdmittedBank: async () => ({
    items: bank.items,
    snapshots: new Map(bank.items.map((i) => [i.id, {}])),
  }),
}));

import map from "@/data/curriculum/sub-skill-map.json";
import { fallbackSubSkill, getSubSkill } from "@/lib/subskills/taxonomy";
import { subSkillOfItem, subSkillOfQuestion } from "@/lib/subskills/map";
import { SKILLS72 } from "@/lib/skills/ids72";
import { bridged72, pool72 } from "./pool72";

/** A real question filed in a sub-skill that is not its skill's catch-all, and bridged to a Library skill. */
function filedReal() {
  for (const [sub, list] of Object.entries(map.subSkills as Record<string, string>)) {
    const skillId = getSubSkill(sub)?.skillId;
    if (!list || !skillId || fallbackSubSkill(skillId) === sub) continue;
    const prefix = list.split(" ")[0];
    const id = `${prefix}${"0".repeat(36 - prefix.length)}`;
    if (!bridged72(id, skillId)) continue;
    return { id, sub, skillId };
  }
  throw new Error("no filed question in the map");
}
const variantId = (n: number) => `ffffffff-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("a variant is filed where its real question is", () => {
  it("sub-skill sets: a variant's sub-skill is its real question's, not the catch-all", () => {
    const real = filedReal();
    const variant = { id: variantId(1), family: `vf:${real.id}` };
    expect(subSkillOfQuestion(real.id, real.skillId)).toBe(real.sub);
    // on its own id a variant would fall to the catch-all, splitting the family
    expect(subSkillOfQuestion(variant.id, real.skillId)).toBe(fallbackSubSkill(real.skillId));
    expect(subSkillOfItem(variant, real.skillId)).toBe(real.sub);
    // a real question is unchanged
    expect(subSkillOfItem({ id: real.id, family: "text:x" }, real.skillId)).toBe(real.sub);
  });

  it("Library skill pools (the bridge): every variant lands in its real question's Library skill", async () => {
    const real = filedReal();
    const item = (id: string, family: string) => ({
      id,
      skillId: real.skillId,
      domainId: "invented",
      section: "math",
      difficulty: 3,
      family,
    });
    bank.items = [
      item(real.id, "text:real"),
      ...Array.from({ length: 12 }, (_, i) => item(variantId(i), `vf:${real.id}`)),
    ];
    const pool = await pool72(
      SKILLS72.map((s) => s.id),
      7
    );
    const of = new Map(pool.items.map((i) => [i.id, i.skill72]));
    const home = of.get(real.id);
    expect(home).toBeTruthy();
    for (let i = 0; i < 12; i++) expect(of.get(variantId(i))).toBe(home);
  });
});
