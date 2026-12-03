import { describe, expect, it, vi } from "vitest";

/** On the tagged path, a variant tagged for another 72-skill than its real question is filed under
 *  its real question's tag, so the family is never split between two skills. Invented ids. */
const t = vi.hoisted(() => ({
  tags: [] as { question_id: string; skill_id: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const state: { skill?: string; ids?: string[]; after?: boolean } = {};
      const q = {
        select: () => q,
        eq: (_c: string, v: string) => ((state.skill = v), q),
        gte: () => ((state.after = true), q),
        lt: () => ((state.after = false), q),
        order: () => q,
        limit: () => q,
        in: (_c: string, ids: string[]) => ((state.ids = ids), q),
        then: (ok: (r: unknown) => unknown) => {
          let data: unknown[] = [];
          if (table === "question_skills72") {
            if (state.ids) data = t.tags.filter((r) => state.ids!.includes(r.question_id));
            else if (state.after)
              data = t.tags
                .filter((r) => r.skill_id === state.skill)
                .map((r) => ({ question_id: r.question_id }));
          } else if (table === "answer_key_entries") {
            data = (state.ids ?? []).map((id) => ({ question_id: id, a: "ma-skill-x", b: null }));
          }
          return Promise.resolve({ data, error: null }).then(ok);
        },
      };
      return q;
    },
  }),
}));
const bank = vi.hoisted(() => ({
  load: (ids: string[]) => {
    const items = ids.map((id) => ({
      id,
      skillId: "ma-skill-x",
      domainId: "invented",
      section: "math",
      difficulty: 3,
      family: id.startsWith("variant") ? "vf:real" : `text:${id}`,
    }));
    return { items, snapshots: new Map(items.map((i) => [i.id, {}])) };
  },
}));
vi.mock("@/lib/assembler/bank", () => ({
  loadAdmittedBank: async (_s: string[], _m: number, _p: boolean, only: Map<string, string[]>) =>
    bank.load([...only.values()].flat()),
  // the sampled questions, each under the catalog skill its tag names
  loadAdmittedByIds: async (ids: string[]) => bank.load(ids),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { pool72 } from "./pool72";

describe("a variant tagged for another skill", () => {
  it("is filed under its real question's 72-skill", async () => {
    const [home, other] = [SKILLS72[0].id, SKILLS72[1].id];
    t.tags = [
      { question_id: "real", skill_id: home },
      { question_id: "variant-1", skill_id: other },
      { question_id: "variant-2", skill_id: home },
    ];
    const pool = await pool72([home, other], 7);
    const of = new Map(pool.items.map((i) => [i.id, i.skill72]));
    expect(of.get("real")).toBe(home);
    expect(of.get("variant-1")).toBe(home);
    expect(of.get("variant-2")).toBe(home);
  });
});
