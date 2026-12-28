// The plan's questions and a person's pace hold on every way into the bank: time trials, and the
// earlier lesson quiz. Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import type { RunView } from "./run-types";
import { TRIAL_PACE } from "./pace-guard";

vi.mock("server-only", () => ({}));
const STUDENT = "user_made_up";
const ATTEMPT = "00000000-0000-4000-8000-000000000001";
const bank = memoryBank({ perSkill: 30 });
const onLesson = bank.quiz_questions.filter((q) => q.subject === "math").slice(0, 5);
for (const q of onLesson) Object.assign(q, { node_id: "ma-03", difficulty_level: 7 });
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  {
    rpc: {
      catalog_pool_rows: memoryPoolRows(() => db.tables),
      start_quiz_attempt_atomic: () => ({ id: ATTEMPT, node_id: "ma-03" }),
    } as never,
  }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));

const { actionStartTimeTrial, actionSubmitRunSection } =
  await import("@/app/learn/quiz-run-actions");
const { actionStartQuiz } = await import("@/app/learn/quiz-actions");
const { getUsage } = await import("@/lib/plans");

const onPro = () =>
  (db.tables.plan_grants = [
    {
      id: "00000000-0000-4000-8000-0000000000a1",
      user_id: STUDENT,
      plan_id: "pro",
      source: "admin",
      source_ref: null,
      sponsor_user_id: null,
      created_at: "2026-01-01T00:00:00Z",
      starts_at: "2026-01-01T00:00:00Z",
      expires_at: null,
      revoked_at: null,
    },
  ]);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  for (const t of ["quiz_runs", "quiz_run_responses", "time_trial_runs", "plan_grants"])
    db.tables[t] = [];
});

async function start(section = "math") {
  const started = await actionStartTimeTrial({ section });
  return started.ok ? (started.value as RunView) : null;
}
const handIn = (view: RunView) =>
  actionSubmitRunSection({
    runId: view.id,
    sectionKey: view.sections[0].key,
    answers: Object.fromEntries(view.sections[0].questions.map((q) => [q.id, "A"])),
    seconds: 900,
  });

describe("time trials", () => {
  it("count toward Free's 50 questions, and end with them", async () => {
    let answered = 0;
    for (let round = 0; round < 5; round++) {
      const view = await start();
      if (!view) break;
      expect((await handIn(view)).ok).toBe(true);
      answered += view.sections[0].questions.length;
    }
    expect(answered).toBeLessThanOrEqual(50);
    expect((await getUsage(STUDENT)).questionsAnswered).toBe(answered);
  });

  it("count each question whose answer the round's end shows, the ones left blank too", async () => {
    const view = (await start())!;
    const ids = view.sections[0].questions.map((q) => q.id);
    const ended = await actionSubmitRunSection({
      runId: view.id,
      sectionKey: view.sections[0].key,
      answers: { [ids[0]]: "A" },
      seconds: 900,
    });
    expect(ended.ok).toBe(true);
    const { reviews } = (ended as { value: RunView }).value;
    expect(Object.keys(reviews).sort()).toEqual([...ids].sort());
    expect(ids.every((id) => reviews[id].correct_answer)).toBe(true);
    expect((await getUsage(STUDENT)).questionsAnswered).toBe(ids.length);
  });

  it("opened before the questions ran out, are not graded after", async () => {
    const [math, reading] = [await start("math"), await start("reading")];
    expect((await handIn(math!)).ok).toBe(true);
    expect((await handIn(reading!)).ok).toBe(true);
    const last = await start("math");
    // the plan's last question went elsewhere while this one was open
    const row = db.tables.quiz_run_responses[0] as Record<string, unknown>;
    for (let i = 0; i < 5; i++)
      db.tables.quiz_run_responses.push({ ...row, id: `x${i}`, question_id: `x${i}` });
    if (last) expect(await handIn(last)).toMatchObject({ ok: false, limit: true });
  });

  it("are graded for a student who sits many, and not at a pace nobody could sit", async () => {
    onPro();
    for (let round = 0; round < TRIAL_PACE.finished; round++)
      expect((await handIn((await start())!)).ok).toBe(true);
    expect(await handIn((await start())!)).toMatchObject({
      ok: false,
      error: "That was very fast. Take a minute, then carry on.",
    });
    // an hour on, they carry on
    for (const run of db.tables.quiz_runs as Record<string, unknown>[])
      if (run.completed_at) run.completed_at = new Date(Date.now() - 2 * 3_600_000).toISOString();
    expect((await handIn((await start())!)).ok).toBe(true);
  });
});

describe("the earlier lesson quiz", () => {
  it("serves only what the plan opens", async () => {
    await expect(actionStartQuiz("ma-03")).rejects.toThrow("no questions yet");
    onPro();
    expect((await actionStartQuiz("ma-03")).questions).toHaveLength(5);
  });
});
