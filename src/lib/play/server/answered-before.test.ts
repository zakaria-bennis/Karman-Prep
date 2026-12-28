// Which questions a finished run shows as missed the last time, on its ending: the last answer before the run decides,
// in quizzes and, for a review, in finished full-length exams. In-memory database. Synthetic ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Data audit review, 2026-12-04: a review start reads only the student's wrong answers, then the
 * right answers to just those questions. A question stays missed until a later answer is right, and
 * is missed again when a still later one is wrong. The in-memory database honors the filters
 * (is_correct, the student's runs), so the reads are exercised as written. Invented ids only.
 */
const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});

import { historyBefore } from "./answered-before";

const qid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
let rid = 0;
const answer = (q: number, right: boolean, minute: number, run = "run-mine") => ({
  id: `response-${++rid}`,
  run_id: run,
  question_id: qid(q),
  skill_id: "invented-skill",
  is_correct: right,
  answered_at: at(minute),
});

beforeEach(() => {
  rid = 0;
  t.tables = {
    quiz_runs: [
      { id: "run-mine", student_id: "student" },
      { id: "run-other", student_id: "someone-else" },
    ],
    quiz_questions: [1, 2, 3, 4].map((n) => ({ id: qid(n), origin: "real" })),
    quiz_run_responses: [],
    exam_sittings: [
      { id: "exam-done", student_id: "student", form: 7, completed_at: at(10) },
      { id: "exam-open", student_id: "student", form: 8, completed_at: null },
      { id: "exam-other", student_id: "someone-else", form: 7, completed_at: at(10) },
    ],
    exam_responses: [],
  };
});
const examAnswer = (q: number, right: boolean, sitting = "exam-done", module = "rw1") => ({
  sitting_id: sitting,
  question_id: qid(q),
  is_correct: right,
  module,
  position: q,
});

describe("the last answer before a run", () => {
  const before = (exams = true) =>
    historyBefore("student", "run-now", [1, 2, 3, 5, 6].map(qid), exams);

  it("is a miss only when the latest one was, whatever came before it", async () => {
    t.tables.quiz_run_responses = [
      answer(1, true, 1),
      answer(1, false, 2),
      answer(2, false, 1),
      answer(2, true, 2),
      answer(3, true, 1),
    ];
    const { times, missedAt } = await before();
    expect([...missedAt]).toEqual([[qid(1), at(2)]]);
    expect(times?.get(qid(1))).toBe(2);
  });

  it("leaves out this run's own answers and another student's", async () => {
    t.tables.quiz_run_responses = [
      { ...answer(1, false, 5), run_id: "run-now" },
      answer(2, false, 5, "run-other"),
    ];
    expect((await before()).missedAt.size).toBe(0);
  });

  it("counts a finished exam's miss in a review, unless it was put right since", async () => {
    t.tables.exam_responses = [examAnswer(5, false), examAnswer(6, false)];
    t.tables.quiz_run_responses = [answer(6, true, 20)];
    expect([...(await before()).missedAt.keys()]).toEqual([qid(5)]);
    expect((await before(false)).missedAt.size).toBe(0);
  });

  it("counts a missed Challenge question in a review: its day, and one time answered", async () => {
    t.tables.daily_challenge_answers = [
      {
        day: "2026-12-01",
        subject: "math",
        student_id: "student",
        question_id: qid(1),
        is_correct: false,
        answered_at: at(3),
      },
    ];
    const review = await before();
    expect([...review.missedAt]).toEqual([[qid(1), at(3)]]);
    expect(review.times?.get(qid(1))).toBe(1);
    // any other run pays as it always has
    const set = await before(false);
    expect(set.missedAt.size).toBe(0);
    expect(set.times?.get(qid(1))).toBeUndefined();
  });

  it("says nothing of an exam still being taken", async () => {
    t.tables.exam_responses = [examAnswer(5, false, "exam-open")];
    expect((await before()).missedAt.size).toBe(0);
  });
});
