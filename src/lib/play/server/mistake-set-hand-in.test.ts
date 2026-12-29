// A mistake set from Start to its end (founder, 2026-12-28): nothing says correct or missed until all of it is
// handed in, also after leaving half way, and a mistake is put right only then. Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_made_up";
const bank = memoryBank({ perSkill: 6 });
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } as never }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));
const { actionResumeRun, actionSubmitRunSection } = await import("@/app/learn/quiz-run-actions");
const { actionStartReview } = await import("@/app/learn/play-actions");
const { missedQuestions } = await import("./missed");
const { getUsage } = await import("@/lib/plans");

const OLD = "2026-12-01T18:00:00.000Z";
const asked = bank.quiz_questions
  .filter((q) => q.servable !== false && Number(q.difficulty_level) <= 5)
  .filter((_, i) => i % 2 === 0)
  .slice(0, 14) as { id: string }[];
const skillOf = (id: string) => {
  const key = bank.answer_key_entries.find((k) => k.question_id === id);
  const said = JSON.stringify(key?.raw_model_response);
  return said.match(/"catalog_skill_id":"([^"]+)"/)![1];
};
const wrong = (id: string, i: number, over = {}) => ({
  id: `r${i}`,
  run_id: "earlier",
  student_id: STUDENT,
  ordinal: i,
  question_id: id,
  skill_id: skillOf(id),
  difficulty: 3,
  is_correct: false,
  student_answer: "B",
  used_hint: false,
  seconds: 60,
  answered_at: OLD,
  ...over,
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.tables.quiz_runs = [
    {
      id: "earlier",
      student_id: STUDENT,
      kind: "practice-set",
      scope: "set72:earlier",
      started_at: OLD,
      completed_at: OLD,
    },
  ];
  db.tables.quiz_run_picks = [];
  db.tables.plan_grants = [];
  db.tables.quiz_run_responses = asked.map((q, i) => wrong(q.id, i));
});
const start = async () => {
  const r = await actionStartReview({});
  if (!r.ok) throw new Error(r.error);
  return r.value.view as RunView;
};
const idsOf = (v: RunView) => v.sections[0].questions.map((q) => q.id);
const handIn = (v: RunView, answers: Record<string, string>) =>
  actionSubmitRunSection({ runId: v.id, sectionKey: v.sections[0].key, answers, seconds: 600 });

describe("a mistake set", { timeout: 30_000 }, () => {
  it("says nothing of how it goes until it is handed in, also when it is left and opened again", async () => {
    const view = await start();
    const ids = idsOf(view);
    expect(ids).toHaveLength(10);
    expect(view).toMatchObject({ grading: "end", title: "Mistake set", reviews: {} });
    expect(JSON.stringify(view)).not.toMatch(/correct_answer|explanation_text/);
    db.tables.quiz_run_picks = ids
      .slice(0, 4)
      .map((question_id) => ({ run_id: view.id, question_id, answer: "A", answered_at: OLD }));
    const again = await start();
    expect(again.id).toBe(view.id);
    expect(again.reviews).toEqual({});
    expect(Object.keys(again.picked ?? {})).toHaveLength(4);
    const resumed = await actionResumeRun({ runId: view.id });
    expect(resumed.ok && resumed.value.reviews).toEqual({});
    // and nothing is put right yet
    expect(await missedQuestions(STUDENT)).toHaveLength(14);
  });

  it("handed in, shows every answer, and only what was right is put right", async () => {
    const view = await start();
    const ids = idsOf(view);
    const snapshots = (db.tables.quiz_runs.find((r) => r.id === view.id) as Record<string, unknown>)
      .snapshots as {
      binding: { questionId: string };
      answer: { correctAnswer: string };
    }[];
    const keyOf = (id: string) =>
      snapshots.find((s) => s.binding.questionId === id)!.answer.correctAnswer;
    const right = ids.slice(0, 6);
    const done = await handIn(view, {
      ...Object.fromEntries(ids.map((id) => [id, "nothing"])),
      ...Object.fromEntries(right.map((id) => [id, keyOf(id)])),
    });
    if (!done.ok) throw new Error(done.error);
    expect(done.value.completedAt).toBeTruthy();
    expect(Object.keys(done.value.reviews).sort()).toEqual([...ids].sort());
    expect(done.value.result?.play).toMatchObject({ mode: "review" });
    const left = (await missedQuestions(STUDENT)).map((q) => q.questionId);
    expect(left).toHaveLength(8);
    for (const id of right) expect(left).not.toContain(id);
    // the next one asks what was not just missed first
    const next = idsOf(await start());
    expect(next).toEqual(
      expect.arrayContaining(asked.map((q) => q.id).filter((id) => !ids.includes(id)))
    );
    // and questions met before cost a plan nothing more
    expect((await getUsage(STUDENT)).questionsAnswered).toBe(14);
  });

  it("handed in with questions left blank, counts only what was answered", async () => {
    const view = await start();
    const [first] = idsOf(view);
    const done = await handIn(view, { [first]: "nothing" });
    if (!done.ok) throw new Error(done.error);
    expect(done.value.result).toMatchObject({ total: 10, answered: 1 });
  });
});
