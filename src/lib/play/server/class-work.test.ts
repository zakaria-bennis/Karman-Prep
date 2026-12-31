// Homework a class shares, from the student's Start: everyone has the same questions, in one order, with the
// question's own letters; one run a student; and it opens only for who it was given to. Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";
import { CLASS_WORK_DONE, HOMEWORK_BACK, PRACTICE_OVER } from "../nothing-to-review";

vi.mock("server-only", () => ({}));
const bank = memoryBank({ perSkill: 6 });
const db = memorySupabase(
  { ...bank, subscriptions: [], plan_grants: [] },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } as never }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));
const { startClassWork } = await import("./class-work");
const { answerQuestion, resumeRun } = await import("@/lib/assembler/runs");

const WORK = "11111111-1111-4111-8111-111111111111";
const ids = (
  bank.quiz_questions as { id: string; servable?: boolean; difficulty_level?: unknown }[]
)
  .filter((q) => q.servable !== false && Number(q.difficulty_level) <= 5)
  .slice(0, 5)
  .map((q) => q.id)
  .reverse();
const work = (over = {}) => ({
  id: WORK,
  class_id: "c1",
  kind: "skill_practice",
  target_id: "m-linear-functions",
  title: "Practice: Linear functions",
  due_on: "2026-12-31",
  created_at: "2026-12-20T00:00:00Z",
  cancelled_at: null,
  student_user_ids: null,
  question_ids: ids,
  ...over,
});

beforeEach(() => {
  db.tables.users = ["1", "2", "3"].map((n) => ({
    id: `u${n}`,
    clerk_id: `s${n}`,
    role: "student",
  }));
  db.tables.school_classes = [{ id: "c1", archived_at: null }];
  // the third student left
  db.tables.school_seats = [
    { id: "seat1", class_id: "c1", student_user_id: "u1", removed_at: null },
    { id: "seat2", class_id: "c1", student_user_id: "u2", removed_at: null },
    { id: "seat3", class_id: "c1", student_user_id: "u3", removed_at: "2026-12-21T00:00:00Z" },
  ];
  db.tables.school_assignments = [work()];
  db.tables.quiz_runs = [];
  db.tables.quiz_run_responses = [];
  db.tables.quiz_run_picks = [];
});

describe("homework a class shares", () => {
  it("asks two classmates the same questions in the same order", async () => {
    const [a, b] = [await startClassWork("s1", WORK), await startClassWork("s2", WORK)];
    // one at a time on the screen, the same first one; the whole list is the saved run's
    expect(a.sections[0].questions[0].id).toBe(ids[0]);
    expect(b.sections[0].questions).toEqual(a.sections[0].questions);
    expect(db.tables.quiz_runs.map((r) => r.sequence)).toEqual([ids, ids]);
    expect(a.scope).toBe(`class:${WORK}`);
    expect(a.id).not.toBe(b.id);
  });

  it("is one run a student: Start again goes on with it, and a finished one is over", async () => {
    const first = await startClassWork("s1", WORK);
    expect((await startClassWork("s1", WORK)).id).toBe(first.id);
    expect(db.tables.quiz_runs).toHaveLength(1);
    db.tables.quiz_runs[0].completed_at = "2026-12-29T00:00:00Z";
    await expect(startClassWork("s1", WORK)).rejects.toThrow(CLASS_WORK_DONE);
  });

  it("opens only for the students it was given to, while it is set", async () => {
    const refused = (who: string) =>
      expect(startClassWork(who, WORK)).rejects.toThrow(HOMEWORK_BACK);
    await refused("s3");
    await refused("nobody");
    db.tables.school_assignments = [work({ student_user_ids: ["u2"] })];
    await refused("s1");
    db.tables.school_assignments = [work({ cancelled_at: "2026-12-22T00:00:00Z" })];
    await refused("s1");
    // personalized work has no questions of its own to open
    db.tables.school_assignments = [work({ question_ids: null })];
    await refused("s1");
    db.tables.school_assignments = [work()];
    db.tables.school_classes = [{ id: "c1", archived_at: "2026-12-22T00:00:00Z" }];
    await refused("s1");
    expect(db.tables.quiz_runs).toHaveLength(0);
  });

  it("leaves out a question that has left the bank", async () => {
    db.tables.school_assignments = [
      work({ question_ids: ["99999999-1111-4111-8111-111111111111", ...ids] }),
    ];
    await startClassWork("s1", WORK);
    expect(db.tables.quiz_runs[0].sequence).toEqual(ids);
  });
});

describe("a practice done in class", () => {
  const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
  const practice = (over = {}) =>
    work({
      practice_started_at: ago(300),
      practice_minutes: 15,
      practice_ended_at: null,
      ...over,
    });
  const answer = (runId: string, n: number) =>
    answerQuestion("s1", { runId, questionId: ids[n], answer: "A", seconds: 40 });
  const start = async (row: ReturnType<typeof work>) => {
    db.tables.school_assignments = [row];
    return (await startClassWork("s1", WORK)).id;
  };
  const end = (seconds: number) => {
    db.tables.school_assignments = [practice({ practice_ended_at: ago(seconds) })];
  };

  it("takes answers while it is on, and none once it is over", async () => {
    const run = await start(practice());
    await answer(run, 0);
    end(121);
    await expect(answer(run, 1)).rejects.toThrow(PRACTICE_OVER);
    await expect(resumeRun("s1", run)).rejects.toThrow(PRACTICE_OVER);
    expect(db.tables.quiz_run_responses).toHaveLength(1);
  });

  it("is over when its time is up, though nobody ended it", async () => {
    const run = await start(practice());
    db.tables.school_assignments = [practice({ practice_started_at: ago(15 * 60 + 121) })];
    await expect(answer(run, 0)).rejects.toThrow(PRACTICE_OVER);
  });

  it("takes the question on the screen as it ended, and only that one", async () => {
    const run = await start(practice());
    end(60);
    await answer(run, 0);
    await expect(answer(run, 1)).rejects.toThrow(PRACTICE_OVER);
    await expect(resumeRun("s1", run)).rejects.toThrow(PRACTICE_OVER);
  });

  it("leaves homework open, the rest of a practice sent as homework too", async () => {
    const run = await start(work({ due_on: "2020-01-01", student_user_ids: ["u1"] }));
    await answer(run, 0);
    expect((await resumeRun("s1", run)).id).toBe(run);
    await answer(run, 1);
    expect(db.tables.quiz_run_responses).toHaveLength(2);
  });
});
