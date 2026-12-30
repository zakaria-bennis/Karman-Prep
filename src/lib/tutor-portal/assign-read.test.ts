// The Homework page reads all of a tutor's students together: the number of reads must not grow with the
// students (35 once asked the database about two thousand times), and each still gets their own answers.
// Invented ids, on an in-memory database.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { SKILLS72 } from "@/lib/skills/ids72";
import { getPlans } from "@/lib/plans/many";
import { examsOf, weakestOf } from "./assign-read";

const NOW = Date.UTC(2027, 0, 13, 18);
const at = (days: number) => new Date(NOW + days * 86_400_000).toISOString();
const SKILL = SKILLS72[0];

/** Students who miss eight questions of one skill; the first of them gets all of theirs right. */
const make = (n: number) => {
  const ids = Array.from({ length: n }, (_, i) => `c-${i}`);
  return {
    ids,
    tables: {
      quiz_questions: [{ id: "q1", origin: null, question_skills72: { skill_id: SKILL.id } }],
      question_skills72: [{ question_id: "q1", skill_id: SKILL.id }],
      quiz_runs: ids.map((id) => ({
        id: `r-${id}`,
        student_id: id,
        kind: "practice-set",
        started_at: at(-3),
        completed_at: at(-3),
        form: {},
        result: null,
      })),
      quiz_run_responses: ids.flatMap((id, s) =>
        Array.from({ length: 8 }, (_, i) => ({
          id: `${id}-${i}`,
          run_id: `r-${id}`,
          student_id: id,
          question_id: "q1",
          skill_id: "",
          is_correct: s === 0,
          answered_at: at(-3),
          used_hint: false,
          response_time_seconds: 60,
          ordinal: i,
        }))
      ),
      student_skill72_levels: ids.map((id) => ({ student_id: id, skill_id: SKILL.id, level: 1 })),
      catalog_practice_sessions: [],
      daily_challenge_answers: [],
      exam_sittings: [
        { id: "e1", student_id: "c-1", form: 3, completed_at: null, result: null },
      ] as Record<string, unknown>[],
      plan_grants: [],
      subscriptions: [],
    },
  };
};

const read = async (n: number) => {
  const { ids, tables } = make(n);
  const memory = memorySupabase(tables);
  h.client = memory.client;
  const db = memory.client as unknown as SupabaseClient;
  const [exams, weakest, plans] = await Promise.all([
    examsOf(db, ids, NOW),
    weakestOf(db, ids, NOW),
    getPlans(ids),
  ]);
  return { exams, weakest, plans, reads: memory.stats.requests };
};

describe("reading many students for the Homework page", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks the database as often for 35 students as for 2", async () => {
    const [few, many] = [await read(2), await read(35)];
    expect(many.reads).toBe(few.reads);
    expect(many.reads).toBeLessThan(15);
  });

  it("gives each student their own weak spots, exams and plan", async () => {
    const { exams, weakest, plans } = await read(3);
    expect(weakest.get("c-0")).toEqual([]);
    expect(weakest.get("c-1")).toMatchObject([
      { skill: SKILL.name, reason: "Stalled", answers: 8 },
    ]);
    expect(exams.get("c-1")).toMatchObject({ taken: [3], last: null, first: null });
    expect(exams.get("c-0")?.taken).toEqual([]);
    expect(plans.get("c-2")?.planId).toBe("free");
  });

  it("throws when the answers can't be read, so no one is told there is no weak spot", async () => {
    const { ids, tables } = make(2);
    const { client } = memorySupabase(tables, { fails: (table) => table === "quiz_run_responses" });
    h.client = client;
    await expect(weakestOf(client as unknown as SupabaseClient, ids, NOW)).rejects.toThrow();
  });
});
