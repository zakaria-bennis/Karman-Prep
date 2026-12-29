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

import { missedQuestions } from "./missed";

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
    daily_challenge_answers: [],
  };
});
const challengeAnswer = (q: number, right: boolean, minute: number, student = "student") => ({
  day: "2026-12-01",
  subject: q % 2 ? "math" : "reading",
  student_id: student,
  question_id: qid(q),
  is_correct: right,
  answered_at: at(minute),
});
const examAnswer = (q: number, right: boolean, sitting = "exam-done", module = "rw1") => ({
  sitting_id: sitting,
  question_id: qid(q),
  is_correct: right,
  module,
  position: q,
});

describe("missed questions", () => {
  it("a wrong answer put right later is no longer missed", async () => {
    t.tables.quiz_run_responses = [answer(1, false, 1), answer(1, true, 2), answer(2, false, 3)];
    const missed = await missedQuestions("student");
    expect(missed.map((m) => m.questionId)).toEqual([qid(2)]);
  });

  it("wrong, then right, then wrong again is missed, at the last wrong answer", async () => {
    t.tables.quiz_run_responses = [answer(1, false, 1), answer(1, true, 2), answer(1, false, 3)];
    const missed = await missedQuestions("student");
    expect(missed).toHaveLength(1);
    expect(missed[0]).toMatchObject({ questionId: qid(1), at: at(3) });
  });

  it("another student's answers neither add misses nor put mine right", async () => {
    t.tables.quiz_run_responses = [
      answer(1, false, 1),
      answer(1, true, 2, "run-other"),
      answer(3, false, 3, "run-other"),
    ];
    const missed = await missedQuestions("student");
    expect(missed.map((m) => m.questionId)).toEqual([qid(1)]);
  });

  it("a right answer alone is not a miss", async () => {
    t.tables.quiz_run_responses = [answer(4, true, 1)];
    expect(await missedQuestions("student")).toEqual([]);
  });

  it("a finished exam's misses count, with the exam they belong to, in the exam's order", async () => {
    t.tables.exam_responses = [
      examAnswer(5, false, "exam-done", "m1"),
      examAnswer(6, false),
      examAnswer(7, true),
    ];
    const missed = await missedQuestions("student");
    expect(missed.map((m) => [m.questionId, m.exam])).toEqual([
      [qid(6), 7],
      [qid(5), 7],
    ]);
  });

  it("an exam still being taken gives nothing away, and neither does another student's", async () => {
    t.tables.exam_responses = [
      examAnswer(5, false, "exam-open"),
      examAnswer(6, false, "exam-other"),
    ];
    expect(await missedQuestions("student")).toEqual([]);
  });

  it("an exam's miss answered right in a review since is put right; missed again, it is not", async () => {
    t.tables.exam_responses = [examAnswer(5, false), examAnswer(6, false)];
    t.tables.quiz_run_responses = [answer(5, true, 20), answer(6, false, 21)];
    const missed = await missedQuestions("student");
    expect(missed).toHaveLength(1);
    expect(missed[0]).toMatchObject({ questionId: qid(6), exam: 7, at: at(21) });
  });

  it("a missed Challenge question counts, the student's own only", async () => {
    t.tables.daily_challenge_answers = [
      challengeAnswer(1, false, 5),
      challengeAnswer(2, true, 6),
      challengeAnswer(3, false, 7, "someone-else"),
    ];
    const missed = await missedQuestions("student");
    expect(missed).toEqual([
      expect.objectContaining({ questionId: qid(1), challenge: true, at: at(5) }),
    ]);
  });

  it("a Challenge miss answered right in a review since is put right; missed again, it is not", async () => {
    t.tables.daily_challenge_answers = [challengeAnswer(1, false, 5), challengeAnswer(2, false, 5)];
    t.tables.quiz_run_responses = [answer(1, true, 9), answer(2, false, 9)];
    const missed = await missedQuestions("student");
    expect(missed).toEqual([
      expect.objectContaining({ questionId: qid(2), challenge: true, at: at(9) }),
    ]);
  });

  it("a miss taken out of the bank since is not asked again, but an exam's own still is", async () => {
    const hidden = { origin: "real", publish_status: "needs_human_review" };
    t.tables.quiz_questions = [
      { id: qid(1), ...hidden },
      { id: qid(2), origin: "real", is_live: false },
      { id: qid(3), origin: "real", is_live: true, publish_status: "publish_ready" },
      { id: qid(5), ...hidden },
    ];
    t.tables.quiz_run_responses = [answer(1, false, 1), answer(3, false, 2), answer(5, false, 20)];
    t.tables.daily_challenge_answers = [challengeAnswer(2, false, 5)];
    t.tables.exam_responses = [examAnswer(5, false)];
    const missed = await missedQuestions("student");
    expect(missed.map((m) => m.questionId)).toEqual([qid(5), qid(3)]);
  });

  it("a quiz's miss answered right in a later Challenge is put right", async () => {
    t.tables.quiz_run_responses = [answer(1, false, 1)];
    t.tables.daily_challenge_answers = [challengeAnswer(1, true, 5)];
    expect(await missedQuestions("student")).toEqual([]);
  });
});
