// The 72-skill of every question in a long list (a review of all mistakes): the database gives at
// most 1,000 rows a read, and refuses an address with too many ids in it. Invented ids only.
import { expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ reads: [] as number[], tag: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        in: async (_column: string, ids: string[]) => {
          db.reads.push(ids.length);
          if (ids.length > 400) return { data: null, error: { message: "URI too long" } };
          return { data: ids.map((id) => ({ question_id: id, skill_id: db.tag })), error: null };
        },
      }),
    }),
  }),
}));

import { SKILLS72 } from "@/lib/skills/ids72";
import { skills72Of } from "./pool72";

it("files every question of a list longer than one read", async () => {
  db.tag = SKILLS72[0].id;
  const questions = Array.from({ length: 1200 }, (_, i) => ({
    questionId: `q-${i}`,
    catalogSkillId: "none",
  }));
  const filed = await skills72Of([...questions, questions[0]]);
  expect(filed.size).toBe(1200);
  expect(filed.get("q-1199")?.id).toBe(SKILLS72[0].id);
  // each question is asked about once
  expect(db.reads.reduce((a, b) => a + b, 0)).toBe(1200);
});
