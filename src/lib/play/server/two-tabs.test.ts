// The same set or time trial started in two tabs at once is one run (2026-12-28), as the Daily 10 is one a
// day; a start after it is finished, or for another aim, is still a new one. Made-up bank and student.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const STUDENT = "user_two_tabs";
const db = memorySupabase(
  { ...memoryBank({ perSkill: 30 }), quiz_runs: [] },
  { latencyMs: 2, rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/assembler/plan-gate", () => {
  const access = { maxDifficulty: 7, questionsLeft: null, practiceSet: false };
  return {
    assertQuestionsLeft: async () => access,
    loadQuizAccess: async () => access,
    assertNotProOnly: async () => {},
  };
});

const { startEndless, startSkillSet } = await import("./play-runs");
const { startTrial } = await import("./trials");

const set = (aim?: "easier" | "harder") =>
  startSkillSet(STUDENT, "m-linear-functions", async (run) => run, aim);
const STARTS = {
  "a skill set": () => set(),
  "an endless run": () =>
    startEndless(STUDENT, { kind: "skill", skillId: "m-linear-functions" }, async (run) => run),
  "a domain's time trial": () => startTrial(STUDENT, { kind: "domain", domain: "Algebra" }),
  "a section's time trial": () => startTrial(STUDENT, { kind: "section", section: "Math" }),
};
const runs = () => db.tables.quiz_runs as { id: string; completed_at: string | null }[];

/** The run is answered and finished. */
const over = (id: string) => {
  const now = new Date().toISOString();
  (db.tables.quiz_run_responses as unknown[]).push({
    id: "answer",
    run_id: id,
    student_id: STUDENT,
    question_id: "an answered question",
    answered_at: now,
  });
  runs()[0].completed_at = now;
};

beforeEach(() => {
  for (const table of ["quiz_runs", "quiz_run_responses", "quiz_run_picks"]) db.tables[table] = [];
});

describe("the same start in two tabs", () => {
  for (const [name, start] of Object.entries(STARTS))
    it(`${name}: one run, and a new one once it is finished`, async () => {
      const [one, two] = await Promise.all([start(), start()]);
      expect(two.id).toBe(one.id);
      expect(runs()).toHaveLength(1);
      over(one.id);
      const [again, twice] = await Promise.all([start(), start()]);
      expect(again.id).not.toBe(one.id);
      expect(twice.id).toBe(again.id);
      expect(runs()).toHaveLength(2);
    });

  it("a trial set aside, unanswered past its time, gives way to one new round", async () => {
    const old = await STARTS["a domain's time trial"]();
    Object.assign(runs()[0], { started_at: "2026-01-01T00:00:00Z" });
    const [one, two] = await Promise.all([
      STARTS["a domain's time trial"](),
      STARTS["a domain's time trial"](),
    ]);
    expect(one.id).not.toBe(old.id);
    expect(two.id).toBe(one.id);
    expect(runs()).toHaveLength(2);
  });

  it("another aim is another set", async () => {
    const usual = await set();
    const easier = await set("easier");
    const back = await set();
    expect(new Set([usual.id, easier.id, back.id]).size).toBe(3);
  });
});
