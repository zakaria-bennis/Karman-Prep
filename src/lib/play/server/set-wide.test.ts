// A big skill the student has nearly used up: the read of a set shares its places among the difficulties, so the
// new questions left at one difficulty hid behind answered ones at the others. They are found before a repeat.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const STUDENT = "user_wide";
const SKILL = "rw-main-idea";
const db = memorySupabase(
  {
    ...memoryBank({ perSkill: 240, generatedPerSkill: 0 }),
    quiz_runs: [],
    quiz_run_responses: [],
  },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/assembler/plan-gate", () => ({
  assertQuestionsLeft: async () => ({ maxDifficulty: 7, questionsLeft: null, practiceSet: false }),
  assertNotProOnly: async () => {},
}));

const { startSkillSet } = await import("./play-runs");

const mine = () => {
  const ids = new Set(
    db.tables.question_skills72.filter((t) => t.skill_id === SKILL).map((t) => t.question_id)
  );
  return db.tables.quiz_questions.filter((q) => ids.has(q.id));
};
/** The student has answered every question of the skill but these. */
const answeredBut = (left: Set<unknown>) => {
  db.tables.quiz_runs = [
    { id: "old", student_id: STUDENT, kind: "practice-set", completed_at: "2026-12-01T00:00:00Z" },
  ];
  db.tables.quiz_run_responses = mine()
    .filter((q) => !left.has(q.id))
    .map((q, i) => ({
      id: `r${String(i).padStart(4, "0")}`,
      run_id: "old",
      student_id: STUDENT,
      question_id: q.id,
      answered_at: "2026-12-01T00:00:00Z",
    }));
};
const frozen = async () => {
  db.reset();
  await startSkillSet(STUDENT, SKILL, async (run) => run);
  const run = db.tables.quiz_runs.at(-1) as {
    snapshots: { binding: { questionId: string } }[];
  };
  return {
    ids: run.snapshots.map((s) => s.binding.questionId),
    reads: db.stats.byTable["rpc:catalog_pool_rows"] ?? db.stats.byTable.catalog_pool_rows,
  };
};

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("a set on a big skill that is nearly used up", () => {
  it("holds the new questions left at one difficulty, found by one wider read", async () => {
    const left = new Set(
      mine()
        .filter((q) => q.difficulty_level === 6)
        .slice(0, 12)
        .map((q) => q.id)
    );
    expect(left.size).toBe(12);
    answeredBut(left);
    const { ids, reads } = await frozen();
    expect(ids.slice(0, 12).every((id) => left.has(id))).toBe(true);
    expect(reads).toBe(2);
  });

  it("reads once while enough are new", async () => {
    answeredBut(new Set(mine().map((q) => q.id)));
    expect((await frozen()).reads).toBe(1);
  });
});
