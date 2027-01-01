// A mistake set from Start to its end (founder, 2026-12-28): nothing says correct or missed until all of it is
// handed in, also after leaving half way, and a mistake is put right only then. Invented questions.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
const { actionAnswerRunQuestion, actionResumeRun, actionSubmitRunSection, actionTakeHint } =
  await import("@/app/learn/quiz-run-actions");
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

/** Answers kept of a set not handed in yet. */
const keep = (view: RunView, n: number) => {
  db.tables.quiz_run_picks = idsOf(view)
    .slice(0, n)
    .map((question_id) => ({ run_id: view.id, question_id, answer: "A", answered_at: OLD }));
};

describe("a mistake set on Free, near its 50 questions", { timeout: 30_000 }, () => {
  /** `n` questions answered right in practice: they count toward the 50. */
  const practiced = (n: number, from = 0) =>
    Array.from({ length: n }, (_, i) =>
      wrong(asked[0].id, 100 + from + i, { question_id: `made-up-${from + i}`, is_correct: true })
    );
  const graded = (v: RunView) => db.tables.quiz_run_responses.filter((r) => r.run_id === v.id);
  const all = (v: RunView) => Object.fromEntries(idsOf(v).map((id) => [id, "nothing"]));
  beforeEach(() => {
    // twelve missed in the Daily Challenge, which counts for nothing until they are reviewed
    db.tables.daily_challenge_answers = asked.slice(0, 12).map((q, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, "0")}`,
      subject: "math",
      student_id: STUDENT,
      question_id: q.id,
      student_answer: "B",
      is_correct: false,
      answered_at: OLD,
    }));
    db.tables.quiz_run_responses = practiced(46);
  });
  afterEach(() => void (db.tables.daily_challenge_answers = []));

  it("asks only what there is room for, and grades every answer", async () => {
    const view = await start();
    expect(idsOf(view)).toHaveLength(4);
    expect((await handIn(view, all(view))).ok).toBe(true);
    expect(graded(view)).toHaveLength(4);
    expect((await getUsage(STUDENT, undefined)).questionsAnswered).toBe(50);
  });

  it("keeps the mistakes that are counted already beside them", async () => {
    // two of the 46 are mistakes made in practice
    db.tables.quiz_run_responses = [
      ...practiced(44),
      ...asked.slice(12, 14).map((q, i) => wrong(q.id, i)),
    ];
    const ids = idsOf(await start());
    expect(ids).toHaveLength(6);
    expect(ids).toEqual(expect.arrayContaining(asked.slice(12, 14).map((q) => q.id)));
  });

  it("made ready ahead, is made again when the questions went elsewhere before it was begun", async () => {
    db.tables.quiz_run_responses = practiced(30);
    const ready = await start();
    expect(idsOf(ready)).toHaveLength(10);
    expect((await start()).id).toBe(ready.id);
    db.tables.quiz_run_responses.push(...practiced(16, 30));
    const view = await start();
    expect(view.id).not.toBe(ready.id);
    expect(idsOf(view)).toHaveLength(4);
    // and that one is the one opened from then on
    expect((await start()).id).toBe(view.id);
  });

  it("begun, is opened and graded whole though the questions went elsewhere meanwhile", async () => {
    db.tables.quiz_run_responses = practiced(30);
    const view = await start();
    keep(view, 3);
    db.tables.quiz_run_responses.push(...practiced(20, 30));
    expect((await start()).id).toBe(view.id);
    const done = await handIn(view, all(view));
    expect(done.ok && done.value.result).toMatchObject({ total: 10, answered: 10 });
    expect(graded(view)).toHaveLength(10);
    // and no further one is begun
    expect((await actionStartReview({})).ok).toBe(false);
  });
});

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
    expect((await getUsage(STUDENT, undefined)).questionsAnswered).toBe(14);
  });

  it("is not handed in with questions left empty: it says how many, and goes on with every answer", async () => {
    const view = await start();
    keep(view, 4);
    const ids = idsOf(view);
    expect(await handIn(view, { [ids[0]]: "A" })).toMatchObject({
      ok: false,
      left: 6,
      error: "6 questions are left. Answer them all to hand this in.",
    });
    expect(db.tables.quiz_run_responses.filter((r) => r.run_id === view.id)).toHaveLength(0);
    const again = await start();
    expect(again).toMatchObject({ id: view.id, completedAt: null });
    expect(Object.keys(again.picked ?? {})).toHaveLength(4);
    const done = await handIn(view, Object.fromEntries(ids.slice(4).map((id) => [id, "nothing"])));
    expect(done.ok && done.value.result).toMatchObject({ total: 10, answered: 10 });
  });

  it("with a question no longer there to answer, counts only what was answered", async () => {
    const view = await start();
    const [first] = idsOf(view);
    const run = db.tables.quiz_runs.find((r) => r.id === view.id) as Record<string, unknown>;
    const whole = run.snapshots as object[];
    // by its id alone, however a snapshot is kept
    run.snapshots = whole.filter((s) => JSON.stringify(s).includes(`"${first}"`));
    expect(run.snapshots).toHaveLength(1);
    expect((await handIn(view, { [first]: "nothing" })).ok).toBe(true);
    run.snapshots = whole;
    const done = await actionResumeRun({ runId: view.id });
    if (!done.ok) throw new Error(done.error);
    expect(done.value.result).toMatchObject({ total: 10, answered: 1 });
    // its ending shows all ten
    expect(Object.keys(done.value.reviews)).toHaveLength(10);
    const again = await actionResumeRun({ runId: view.id });
    expect(again.ok && again.value.completedAt).toBeTruthy();
    expect(again.ok && Object.keys(again.value.reviews)).toHaveLength(10);
    // and the nine left blank are as they were: to fix, from their old day, missed once
    const now = new Map((await missedQuestions(STUDENT)).map((q) => [q.questionId, q]));
    expect(now.size).toBe(14);
    for (const id of idsOf(view).slice(1)) expect(now.get(id)).toMatchObject({ at: OLD, times: 1 });
    expect(now.get(first)?.times).toBe(2);
    expect(db.tables.quiz_run_responses.filter((r) => r.run_id === view.id)).toHaveLength(1);
  });

  it("goes on with a mistake set, never with a newer review that says right or wrong as it goes", async () => {
    const view = await start();
    keep(view, 4);
    const mine = db.tables.quiz_runs.find((r) => r.id === view.id) as Record<string, unknown>;
    db.tables.quiz_runs.push({
      ...mine,
      id: "11111111-1111-4111-8111-111111111111",
      run_key: "picked",
      form: { ...(mine.form as object), grading: "instant" },
      started_at: new Date(Date.now() + 1000).toISOString(),
    });
    expect((await start()).id).toBe(view.id);
  });

  it("gives no answer and no hint to one who asks about a single question of it", async () => {
    const view = await start();
    const [questionId] = idsOf(view);
    const one = await actionAnswerRunQuestion({
      runId: view.id,
      questionId,
      answer: "A",
      seconds: 60,
    });
    const hint = await actionTakeHint({ runId: view.id, questionId, count: 1 });
    for (const r of [one, hint]) {
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r)).not.toMatch(/correct_answer|explanation|hints/);
    }
    expect(await missedQuestions(STUDENT)).toHaveLength(14);
  });

  it("handed in twice at once, and again later, is counted and paid once", async () => {
    db.tables.student_coin_awards = [];
    const view = await start();
    const answers = Object.fromEntries(idsOf(view).map((id) => [id, "nothing"]));
    await Promise.all([handIn(view, answers), handIn(view, answers)]);
    const paid = JSON.stringify(db.tables.student_coin_awards);
    expect(db.tables.quiz_run_responses.filter((r) => r.run_id === view.id)).toHaveLength(10);
    const again = await handIn(view, answers);
    expect(again.ok && again.value.completedAt).toBeTruthy();
    expect(db.tables.quiz_run_responses.filter((r) => r.run_id === view.id)).toHaveLength(10);
    expect(JSON.stringify(db.tables.student_coin_awards)).toBe(paid);
    const keys = (db.tables.student_coin_awards as { award_key: string }[]).map((a) => a.award_key);
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
