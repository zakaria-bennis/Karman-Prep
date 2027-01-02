// A mistake set a tutor gives as homework (founder, 2026-12-29), from the student's Start to the tutor's "done":
// what it asks, that it opens once and is graded at its end, and that handing it in completes it. Invented questions.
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
    users: [
      { id: "u1", clerk_id: STUDENT, role: "student" },
      { id: "u2", clerk_id: "someone_else", role: "student" },
    ],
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
const { actionSubmitRunSection } = await import("@/app/learn/quiz-run-actions");
const { actionStartReview } = await import("@/app/learn/play-actions");
const { countMistakes } = await import("./mistake-homework");

const OLD = "2026-12-01T18:00:00.000Z";
const [HW, HW2, HW3] = [1, 2, 3].map((n) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`);
const asked = bank.quiz_questions
  .filter((q) => q.servable !== false && Number(q.difficulty_level) <= 5)
  .filter((_, i) => i % 2 === 0)
  .slice(0, 30) as { id: string }[];
const catalogSkill = (id: string) =>
  JSON.stringify(
    bank.answer_key_entries.find((k) => k.question_id === id)?.raw_model_response
  ).match(/"catalog_skill_id":"([^"]+)"/)![1];
const answer = (question_id: string, i: number, over = {}) => ({
  id: `r${i}`,
  run_id: "earlier",
  student_id: STUDENT,
  ordinal: i,
  question_id,
  skill_id: catalogSkill(question_id),
  difficulty: 3,
  is_correct: false,
  student_answer: "B",
  used_hint: false,
  seconds: 60,
  answered_at: OLD,
  ...over,
});
const row = (id: string, over = {}) => ({
  id,
  student_user_id: "u1",
  assigned_by_user_id: "tutor",
  kind: "mistake_set",
  target_id: "mixed",
  title: "Mistake set",
  due_on: "2026-12-31",
  status: "assigned",
  completed_at: null,
  created_at: "2026-12-20T00:00:00Z",
  ...over,
});
const mistakes = (n: number) => {
  db.tables.quiz_run_responses = asked.slice(0, n).map((q, i) => answer(q.id, i));
};
const start = (homeworkId = HW) => actionStartReview({ homeworkId });
const opened = async (id = HW) => {
  const r = await start(id);
  if (!r.ok) throw new Error(r.error);
  return r.value.view as RunView;
};
const idsOf = (v: RunView) => v.sections[0].questions.map((q) => q.id);
const handIn = async (v: RunView, answers?: Record<string, string>) => {
  const r = await actionSubmitRunSection({
    runId: v.id,
    sectionKey: v.sections[0].key,
    answers: answers ?? Object.fromEntries(idsOf(v).map((id) => [id, "nothing"])),
    seconds: 1200,
  });
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const begin = (view: RunView, n = 2) =>
  db.tables.quiz_run_picks.push(
    ...idsOf(view)
      .slice(0, n)
      .map((question_id) => ({ run_id: view.id, question_id, answer: "A", answered_at: OLD }))
  );
const homework = (id = HW) => db.tables.tutor_homework.find((h) => h.id === id)!;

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
  db.tables.daily_challenge_answers = [];
  db.tables.tutor_homework = [row(HW)];
  mistakes(30);
});

describe("a mistake set given as homework", { timeout: 30_000 }, () => {
  it("asks twenty, says nothing until it is handed in, and is then complete", async () => {
    const view = await opened();
    expect(new Set(idsOf(view)).size).toBe(20);
    expect(view).toMatchObject({ grading: "end", title: "Mistake set", reviews: {} });
    expect(JSON.stringify(view)).not.toMatch(/correct_answer|explanation_text/);
    begin(view);
    expect((await opened()).id).toBe(view.id);
    expect(homework().status).toBe("assigned");
    const done = await handIn(view);
    expect(done.completedAt).toBeTruthy();
    expect(Object.keys(done.reviews)).toHaveLength(20);
    expect(homework()).toMatchObject({ status: "completed", completed_at: done.completedAt });
    // it is not given again
    expect(await start()).toMatchObject({ ok: false, error: expect.stringMatching(/^All fixed/) });
  });

  it("is not done half: with questions left empty it stays open, for everyone who reads it", async () => {
    const view = await opened();
    begin(view, 3);
    await expect(handIn(view, {})).rejects.toThrow("17 questions are left.");
    expect(homework()).toMatchObject({ status: "assigned", completed_at: null });
    expect((await opened()).id).toBe(view.id);
  });

  it("asks what there is: one mistake is a set of one", async () => {
    mistakes(1);
    const view = await opened();
    expect(idsOf(view)).toEqual([asked[0].id]);
    await handIn(view);
    expect(homework().status).toBe("completed");
  });

  it("on one skill, asks that skill's mistakes and no other, under the homework's own name", async () => {
    const { skills, all } = await countMistakes(STUDENT);
    expect(all).toBe(30);
    const [skill, n] = Object.entries(skills)[0];
    db.tables.tutor_homework = [row(HW, { target_id: skill, title: "Mistake set: One" })];
    const view = await opened();
    expect(idsOf(view)).toHaveLength(n);
    expect(view.title).toBe("Mistake set: One");
  });

  it("leaves out a mistake whose question is no longer in the bank", async () => {
    mistakes(3);
    const gone = db.tables.quiz_questions.find((q) => q.id === asked[0].id)!;
    const was = { ...gone };
    Object.assign(gone, { status: "archived", servable: false, is_active: false });
    try {
      const view = await opened();
      expect(idsOf(view)).not.toContain(asked[0].id);
      expect(idsOf(view).length).toBeGreaterThan(0);
    } finally {
      Object.assign(gone, was);
    }
  });

  it("keeps two at once apart: handing one in leaves the other as it was", async () => {
    db.tables.tutor_homework = [row(HW), row(HW2)];
    const [one, two] = [await opened(HW), await opened(HW2)];
    expect(one.id).not.toBe(two.id);
    begin(one);
    begin(two);
    await handIn(one);
    expect([homework(HW).status, homework(HW2).status]).toEqual(["completed", "assigned"]);
    expect((await opened(HW2)).id).toBe(two.id);
    // nor does the student's own mistake set open or finish either of them
    const own = await actionStartReview({});
    expect(own.ok && own.value.view.id).not.toBe(two.id);
  });

  it("taken back once begun, can still be finished and stays taken back", async () => {
    const view = await opened();
    begin(view);
    Object.assign(homework(), { status: "cancelled", cancelled_at: OLD });
    expect((await opened()).id).toBe(view.id);
    expect((await handIn(view)).completedAt).toBeTruthy();
    expect(homework()).toMatchObject({ status: "cancelled", completed_at: null });
  });

  it("taken back before it was begun, deleted, or somebody else's, does not start", async () => {
    db.tables.tutor_homework = [
      row(HW, { status: "cancelled" }),
      row(HW2, { student_user_id: "u2" }),
      row(HW3, { kind: "skill_practice" }),
    ];
    const none = "99999999-1111-4111-8111-111111111111";
    for (const id of [HW, HW2, HW3, none])
      expect(await start(id)).toEqual({
        ok: false,
        error: "This homework is no longer set for you.",
      });
    expect(db.tables.quiz_runs).toHaveLength(1);
  });

  it("is complete when every mistake it was about was fixed before it was started", async () => {
    db.tables.quiz_run_responses = [];
    expect(await start()).toMatchObject({ ok: false, error: expect.stringMatching(/^All fixed/) });
    expect(homework().status).toBe("completed");
  });

  it("marks one handed in but not marked then, when it is next opened", async () => {
    await handIn(await opened());
    Object.assign(homework(), { status: "assigned", completed_at: null });
    expect((await start()).ok).toBe(false);
    expect(homework().status).toBe("completed");
  });
});

describe("on Free", { timeout: 30_000 }, () => {
  /** `n` questions answered in practice, of Free's 50. */
  const practiced = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      answer(asked[0].id, 100 + i, { question_id: `made-up-${i}`, is_correct: true })
    );
  // missed in the Daily Challenge, which counts for nothing until it is reviewed
  const challenges = (n: number) => {
    db.tables.daily_challenge_answers = asked.slice(0, n).map((q, i) => ({
      day: `2026-11-${String(i + 1).padStart(2, "0")}`,
      subject: "math",
      student_id: STUDENT,
      question_id: q.id,
      student_answer: "B",
      is_correct: false,
      answered_at: OLD,
    }));
  };

  it("asks only what the plan has room for, and none once it is used up", async () => {
    challenges(12);
    db.tables.quiz_run_responses = practiced(46);
    expect(idsOf(await opened())).toHaveLength(4);
    db.tables.quiz_runs = db.tables.quiz_runs.slice(0, 1);
    db.tables.quiz_run_responses = practiced(50);
    expect(await start()).toMatchObject({ ok: false, limit: true });
    expect(homework().status).toBe("assigned");
  });

  it("does not give two sets the same room", async () => {
    challenges(24);
    db.tables.quiz_run_responses = practiced(40);
    db.tables.tutor_homework = [row(HW), row(HW2)];
    const one = await opened(HW);
    expect(idsOf(one)).toHaveLength(10);
    begin(one);
    // all the room there was is the first one's: the second may ask only the same questions
    const two = await start(HW2);
    if (two.ok) for (const id of idsOf(two.value.view as RunView)) expect(idsOf(one)).toContain(id);
    else expect(two.limit).toBe(true);
    expect(homework(HW2).status).toBe("assigned");
  });
});
