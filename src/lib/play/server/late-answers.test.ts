// A round open on two devices: one hands it in, and an answer the other gave is kept while it is being graded. It
// was said to be saved, so it counts (2027-01-01). Invented questions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";
import type { RunView } from "@/lib/assembler/run-types";

vi.mock("server-only", () => ({}));
const STUDENT = "user_two_devices";
const OLD = "2026-12-01T18:00:00.000Z";
const bank = memoryBank({ perSkill: 30 });
const t = vi.hoisted(() => ({ meanwhile: () => {}, unread: false, reads: 0 }));
const db = memorySupabase(
  {
    ...bank,
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  {
    rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } as never,
    fails: (table) => table === "quiz_run_picks" && t.unread && ++t.reads > 1,
  }
);
// what the other device does stands between the read of the kept answers and the first graded one
const from = db.client.from.bind(db.client);
db.client.from = ((table: string) => {
  const q = from(table) as unknown as { upsert: (...a: unknown[]) => unknown };
  if (table !== "quiz_run_responses") return q;
  const upsert = q.upsert.bind(q);
  q.upsert = (...a) => {
    t.meanwhile();
    t.meanwhile = () => {};
    return upsert(...a);
  };
  return q;
}) as never;
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(f: T) => f,
}));
vi.mock("@/lib/assembler/pace-guard", async (real) => ({
  ...(await real<object>()),
  assertTrialPace: async () => undefined,
  assertAnswerPace: async () => undefined,
}));
const { submitSection } = await import("@/lib/assembler/runs");
const { gradeLate } = await import("@/lib/assembler/section-answers");
const { getOwnedRun } = await import("@/lib/assembler/run-store");
const { startTrial } = await import("./trials");
const { actionStartReview } = await import("@/app/learn/play-actions");

const rightOf = (id: string) =>
  (bank.quiz_questions as { id: string; correct_answer: string }[]).find((q) => q.id === id)!
    .correct_answer;
const idsOf = (v: RunView) => v.sections[0].questions.map((q) => q.id);
const keep = (v: RunView, question_id: string, answer: string | null, at = new Date()) => {
  const rows = db.tables.quiz_run_picks;
  const was = rows.find((r) => r.question_id === question_id);
  const row = { run_id: v.id, question_id, answer, answered_at: at.toISOString() };
  if (was) Object.assign(was, row);
  else rows.push(row);
};
const graded = (v: RunView, id: string) =>
  db.tables.quiz_run_responses.find((r) => r.run_id === v.id && r.question_id === id);
const handIn = (v: RunView, answers: Record<string, string>) =>
  submitSection(STUDENT, {
    runId: v.id,
    sectionKey: v.sections[0].key,
    answers,
    given: Object.fromEntries(Object.keys(answers).map((id) => [id, OLD])),
    seconds: 300,
  });

/** A time trial whose clock has just run out: it is handed in with what there is. */
const timeUp = async () => {
  const view = (await startTrial(STUDENT, {
    kind: "domain",
    domain: "Algebra",
  })) as unknown as RunView;
  const run = db.tables.quiz_runs.find((r) => r.id === view.id) as {
    started_at: string;
    form: { waiting?: boolean };
  };
  delete run.form.waiting;
  run.started_at = new Date(Date.now() - view.sections[0].seconds! * 1000).toISOString();
  return view;
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(t, { meanwhile: () => {}, unread: false, reads: 0 });
  for (const table of ["quiz_runs", "quiz_run_responses", "quiz_run_picks"]) db.tables[table] = [];
});

describe("an answer kept while the round is being graded", { timeout: 60_000 }, () => {
  it("counts in a time trial, in its result too", async () => {
    const trial = await timeUp();
    const [one, two] = idsOf(trial);
    t.meanwhile = () => {
      keep(trial, one, rightOf(one));
      keep(trial, two, rightOf(two));
    };
    const done = await handIn(trial, { [one]: "nothing" });
    expect(graded(trial, one)).toMatchObject({ student_answer: rightOf(one), is_correct: true });
    expect(graded(trial, two)).toMatchObject({ student_answer: rightOf(two), is_correct: true });
    expect(done.result?.trial).toMatchObject({ correct: 2, answered: 2 });
  });

  it("an older one from the other device changes nothing, nor does a second read that fails", async () => {
    const trial = await timeUp();
    const [one, two] = idsOf(trial);
    keep(trial, two, rightOf(two));
    t.meanwhile = () => keep(trial, one, rightOf(one), new Date("2026-11-01T00:00:00Z"));
    t.unread = true;
    await handIn(trial, { [one]: "nothing" });
    expect(graded(trial, one)).toMatchObject({ student_answer: "nothing" });
    expect(graded(trial, two)).toMatchObject({ student_answer: rightOf(two) });
  });

  it("counts in a mistake set, and for a question left blank in it", async () => {
    const asked = (
      bank.quiz_questions as { id: string; servable?: boolean; difficulty_level: number }[]
    )
      .filter((q) => q.servable !== false && Number(q.difficulty_level) <= 5)
      .slice(0, 4);
    const skillOf = (id: string) =>
      JSON.stringify(
        bank.answer_key_entries.find((k) => k.question_id === id)?.raw_model_response
      ).match(/"catalog_skill_id":"([^"]+)"/)![1];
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
    db.tables.quiz_run_responses = asked.map((q, i) => ({
      id: `r${i}`,
      run_id: "earlier",
      student_id: STUDENT,
      ordinal: i,
      question_id: q.id,
      skill_id: skillOf(q.id),
      difficulty: 3,
      is_correct: false,
      student_answer: "B",
      used_hint: false,
      seconds: 60,
      answered_at: OLD,
    }));
    const started = await actionStartReview({});
    if (!started.ok) throw new Error(started.error);
    const set = started.value.view as RunView;
    const ids = idsOf(set);
    const [one, two, three] = ids;
    t.meanwhile = () => keep(set, two, rightOf(two));
    await handIn(set, Object.fromEntries(ids.map((id) => [id, "nothing"])));
    expect(graded(set, one)).toMatchObject({ student_answer: "nothing", is_correct: false });
    expect(graded(set, two)).toMatchObject({ student_answer: rightOf(two), is_correct: true });

    // a question noted as left blank gets its row, and is off that list
    db.tables.quiz_run_responses = [];
    db.tables.quiz_run_picks = [];
    keep(set, two, rightOf(two));
    const run = (await getOwnedRun(set.id, STUDENT))!;
    const row = { ordinal: 1, sectionKey: "s", skillId: "m-linear-functions", difficulty: 3 };
    const now = await gradeLate(
      run,
      { sent: { answers: {} }, kept: {}, rows: [], blank: [two, three] },
      (questionId, studentAnswer) => ({
        ...row,
        questionId,
        studentAnswer,
        isCorrect: true,
        usedHint: false,
        seconds: 0,
        answeredAt: OLD,
        levelBefore: null,
        levelAfter: null,
      })
    );
    expect(graded(set, two)).toMatchObject({ student_answer: rightOf(two) });
    expect(graded(set, three)).toBeUndefined();
    expect(now.form.blank).toEqual([three]);
  });
});
