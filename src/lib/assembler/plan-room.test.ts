// What fits a plan with a question limit, on each way an answer is saved: a time trial's hand in, single
// answers sent together, and the earlier lesson quiz from its first question to its result. Invented
// questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import type { StudentQuizReview } from "@/types/quiz";
import type { RunView } from "./run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_made_up";
const ATTEMPT = "00000000-0000-4000-8000-000000000001";
type Row = Record<string, unknown>;
const bank = memoryBank({ perSkill: 30 });
const lesson = bank.quiz_questions.filter((q) => q.subject === "math").slice(0, 8);
lesson.forEach((q, i) =>
  Object.assign(q, {
    node_id: "ma-03",
    difficulty_level: 1 + (i % 4),
    display_order: i,
    practice_plan: true,
  })
);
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
      record_quiz_response_once: (a: Row) => {
        const n = db.tables.question_responses.length;
        const row = {
          id: `r${String(n).padStart(3, "0")}`,
          attempt_id: a.p_attempt_id,
          student_id: a.p_student_id,
          question_id: a.p_question_id,
          student_answer: a.p_answer,
          is_correct: a.p_correct,
          answered_at: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
        };
        db.tables.question_responses.push(row);
        return row;
      },
    } as never,
  }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
// how many answers the finished set was counted with
const completed = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/lib/supabase/queries/quiz/attempts", async (real) => ({
  ...(await real<object>()),
  completeQuizAttemptAtomic: async (
    _a: string,
    _s: string,
    _n: string,
    set: { expectedCount: number }
  ) => {
    completed.count = set.expectedCount;
    return { score: 0, newStatus: "in_progress", confidenceBand: "struggling" };
  },
}));
vi.mock("next/cache", async (real) => ({ ...(await real<object>()), revalidatePath: vi.fn() }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));

const { actionAnswerRunQuestion, actionStartPracticeSet, actionSubmitRunSection } =
  await import("@/app/learn/quiz-run-actions");
const { actionStartTrial } = await import("@/app/learn/play-actions");
const { actionStartQuiz, actionRecordResponse, actionCompleteQuiz } =
  await import("@/app/learn/quiz-actions");
const { prepareQuizSession } = await import("@/lib/quiz-session");
const { CATALOG_SKILLS } = await import("@/data/curriculum/skill-catalog");
const { getUsage } = await import("@/lib/plans");
const { fitting } = await import("./plan-room");

const used = async () => (await getUsage(STUDENT, undefined)).questionsAnswered;
/** `n` questions answered in earlier lessons, months ago. */
const answeredBefore = (n: number, ids: string[] = []) => {
  for (let i = 0; i < n; i++)
    db.tables.question_responses.push({
      id: `before-${String(i).padStart(3, "0")}`,
      attempt_id: "earlier",
      student_id: STUDENT,
      question_id: ids[i] ?? `before-${i}`,
      answered_at: "2025-01-01T00:00:00Z",
    });
};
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
  completed.count = 0;
  for (const t of [
    "quiz_runs",
    "quiz_run_responses",
    "quiz_run_picks",
    "question_responses",
    "time_trial_runs",
    "plan_grants",
    "webhook_events",
  ])
    db.tables[t] = [];
  db.tables.quiz_attempts = [
    { id: ATTEMPT, student_id: STUDENT, node_id: "ma-03", completed_at: null },
  ];
});

it("fits what is counted already, and the first new ones", () => {
  expect([...fitting(["a", "b", "c", "d"], new Set(["c"]), 2)].sort()).toEqual(["a", "b", "c"]);
  expect([...fitting(["a", "c"], new Set(["c"]), 0)]).toEqual(["c"]);
});

describe("a time trial handed in", { timeout: 60_000 }, () => {
  const start = async () => {
    const started = await actionStartTrial({ scope: { kind: "section", section: "Math" } });
    if (!started.ok) throw new Error(started.error);
    return started.value.view as RunView;
  };
  const handIn = (view: RunView, ids: string[]) =>
    actionSubmitRunSection({
      runId: view.id,
      sectionKey: view.sections[0].key,
      answers: Object.fromEntries(ids.map((id) => [id, "A"])),
      seconds: 900,
    });

  it("is graded on the questions that still fit, the answered ones first, and finishes", async () => {
    const view = await start();
    const ids = view.sections[0].questions.map((q) => q.id);
    answeredBefore(47);
    const answered = ids.slice(-4);
    // its time ran out with the rest still empty
    const run = db.tables.quiz_runs.find((r) => r.id === view.id)!;
    run.started_at = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const done = await handIn(view, answered);
    expect(done.ok).toBe(true);
    const after = (done as { value: RunView }).value;
    expect(await used()).toBe(50);
    expect(after.completedAt).toBeTruthy();
    expect(Object.keys(after.reviews).sort()).toEqual(answered.slice(0, 3).sort());
    expect(after.sections[0].questions).toHaveLength(3);
    expect(after.result?.trial?.questions).toBe(3);
    // sent again, it is the same finished round
    expect(await handIn(view, ids)).toMatchObject({ ok: true });
    expect(await used()).toBe(50);
  });

  it("is graded whole when it fits, questions counted before taking nothing", async () => {
    const view = await start();
    const ids = view.sections[0].questions.map((q) => q.id);
    answeredBefore(48, ids.slice(2));
    const done = await handIn(view, ids);
    expect(Object.keys((done as { value: RunView }).value.reviews)).toHaveLength(ids.length);
    expect(await used()).toBe(50);
  });
});

describe("single answers sent together", { timeout: 60_000 }, () => {
  const open = async () => {
    const views: RunView[] = [];
    for (const { id } of CATALOG_SKILLS.filter((s) => s.subject === "math").slice(0, 4)) {
      const started = await actionStartPracticeSet({ skillId: id });
      if (started.ok) views.push(started.value);
    }
    expect(views).toHaveLength(4);
    return views;
  };
  const answer = (view: RunView) =>
    actionAnswerRunQuestion({
      runId: view.id,
      questionId: view.sections[0].questions[0].id,
      answer: "A",
      seconds: 30,
    });

  it("are each counted before the next is saved", async () => {
    const views = await open();
    answeredBefore(49);
    const results = await Promise.all(views.map(answer));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results) if (!r.ok) expect(r.limit).toBe(true);
    expect(await used()).toBe(50);
    expect(db.tables.webhook_events).toEqual([]);
  });

  it("the last question sent twice at once gives both the saved answer", async () => {
    const [view] = await open();
    answeredBefore(49);
    const results = await Promise.all([answer(view), answer(view)]);
    const reviews = results.map((r) => r.ok && (r.value as { review?: object }).review);
    expect(reviews[0]).toMatchObject({ studentAnswer: "A" });
    expect(reviews[1]).toMatchObject({ studentAnswer: "A" });
    expect(await used()).toBe(50);
    // a new question is still past the plan
    const again = await answer((await open())[1]).catch(() => null);
    expect(again).toMatchObject({ ok: false, limit: true });
  });

  it("take no turn on a plan without a limit", async () => {
    onPro();
    const views = await open();
    db.stats.byTable.webhook_events = 0;
    const results = await Promise.all(views.map(answer));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(db.stats.byTable.webhook_events).toBe(0);
  });
});

describe("the earlier lesson quiz", () => {
  type Started = Awaited<ReturnType<typeof actionStartQuiz>>;
  /** Plays the set as the page does: the next question comes from the questions it was sent. */
  const play = async (set: Started) => {
    const responses = [...set.responses];
    for (;;) {
      const next = prepareQuizSession(set.questions, responses).next;
      if (!next) return responses.length;
      const review = (await actionRecordResponse({
        attempt_id: ATTEMPT,
        question_id: next.id,
        student_answer: "A",
        response_time_seconds: 20,
      })) as StudentQuizReview;
      expect(review).toHaveProperty("isCorrect");
      responses.push({ question_id: next.id, is_correct: review.isCorrect } as never);
    }
  };
  const complete = () =>
    actionCompleteQuiz({ attemptId: ATTEMPT, nodeId: "ma-03", subject: "math" });

  it("sends no more new questions than the plan has left, and is finished with them", async () => {
    answeredBefore(47);
    const set = await actionStartQuiz("ma-03");
    expect(set.questions).toHaveLength(3);
    expect(await play(set)).toBe(3);
    await complete();
    expect(completed.count).toBe(3);
    expect(await used()).toBe(50);
  });

  it("is whole while the plan has enough left", async () => {
    answeredBefore(10);
    const set = await actionStartQuiz("ma-03");
    expect(set.questions).toHaveLength(8);
    expect(await play(set)).toBe(8);
    await complete();
    expect(completed.count).toBe(8);
  });

  it("goes on from a page opened when more were left", async () => {
    answeredBefore(44);
    const set = await actionStartQuiz("ma-03");
    expect(set.questions).toHaveLength(6);
    db.tables.question_responses.push(
      ...["x", "y", "z"].map((id) => ({
        id,
        attempt_id: "another",
        student_id: STUDENT,
        question_id: id,
        answered_at: "2025-01-01T00:00:00Z",
      }))
    );
    const next = prepareQuizSession(set.questions, []).next!;
    expect(
      await actionRecordResponse({
        attempt_id: ATTEMPT,
        question_id: next.id,
        student_answer: "A",
        response_time_seconds: 20,
      })
    ).toHaveProperty("isCorrect");
  });
});
