// The cat joins at the first skill at the top level. That level is the 72 skills' Proficient, read
// by the one rule every screen reads (data audit review, 2026-12-04): the old store's top level,
// which the portal never writes, decided it before. In-memory database. Invented ids only.
import { describe, expect, it, vi } from "vitest";
import { SKILLS72 } from "@/lib/skills/ids72";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});

import { loadRewardFacts } from "./server";

const ME = "synthetic_rewards_a";

describe("the companions' facts", () => {
  it("counts the 72 skills at Proficient, not the old store's top level", async () => {
    t.tables = memorySupabase({
      student_skill72_levels: [{ student_id: ME, skill_id: SKILLS72[0].id, level: 3, sets: 3 }],
      // an old sub-skill row at its top level counts for nothing now
      student_skill_levels: [
        {
          student_id: ME,
          skill_id: "sub-old",
          level: 4,
          run: 0,
          answered: 12,
          last_practiced_at: null,
        },
      ],
    }).tables;
    expect((await loadRewardFacts(ME)).conquered).toBe(1);
  });

  it("no skill at Proficient: none", async () => {
    t.tables = memorySupabase({
      student_skill72_levels: [{ student_id: ME, skill_id: SKILLS72[0].id, level: 2, sets: 1 }],
    }).tables;
    expect((await loadRewardFacts(ME)).conquered).toBe(0);
  });

  it("counts only the 72 skills: a saved row under any other id at the top level is none", async () => {
    t.tables = memorySupabase({
      student_skill72_levels: [{ student_id: ME, skill_id: "not-a-72-skill", level: 3, sets: 3 }],
    }).tables;
    expect((await loadRewardFacts(ME)).conquered).toBe(0);
  });
});
