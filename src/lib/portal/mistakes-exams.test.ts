// Finished full-length exams in the Mistake Log (founder, 2026-12-24): named as their results name them,
// every question marked as an exam's so Chat never offers one, and an exam still being taken never read.
// Invented questions only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { savedOf } from "@/app/dashboard/student/_portal/ChatQuestions";
import { memorySupabase } from "@/test/memory-supabase";
import { SKILLS72 } from "@/lib/skills/ids72";
import { examName } from "@/lib/exams/placement";
import { missedSince } from "./still-missed";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/generator/gate", () => ({ servableOnly: <T>(q: T) => q }));
const SKILL = SKILLS72.find((s) => s.section === "Math")!;
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_db: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, SKILL.name])),
}));

import { MAX_EXAMS, readSittings } from "./mistakes";

const qid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
const question = (n: number, pool: string) => ({
  id: qid(n),
  pool,
  origin: "real",
  subject: "math",
  question_text: `Invented question ${n}`,
  correct_answer: "A",
  explanation_text: "Because.",
  answer_choices: ["A", "B"].map((letter) => ({ letter, choice_text: letter })),
});
const examAnswer = (n: number, answer: string | null, module = "rw1", position = 0) => ({
  question_id: qid(n),
  module,
  position,
  answer,
  is_correct: answer === "A",
  seconds: 60,
});
/** A sitting, and its answers in their own table. */
const sit = (id: string, done: boolean, minute: number, answers: Record<string, unknown>[]) => {
  tables.exam_sittings.push(sitting(id, done, minute));
  tables.exam_responses.push(...answers.map((a) => ({ ...a, sitting_id: id })));
};
const sitting = (id: string, done: boolean, minute: number) => ({
  id,
  student_id: "student",
  form: 2,
  started_at: at(minute),
  completed_at: done ? at(minute + 5) : null,
  result: done ? { total: 1240 } : null,
});
let tables: Record<string, Record<string, unknown>[]>;
const read = async () =>
  (await readSittings(memorySupabase(tables).client as unknown as SupabaseClient, "student"))(
    () => 0,
    "America/Chicago"
  );

beforeEach(() => {
  tables = {
    catalog_practice_sessions: [],
    quiz_runs: [],
    student_saved_questions: [],
    quiz_questions: [1, 2, 3].map((n) => question(n, "test")),
    exam_sittings: [],
    exam_responses: [],
  };
  sit("done", true, 0, [
    examAnswer(2, null, "m1"),
    examAnswer(1, "B", "rw1", 1),
    examAnswer(3, "A"),
  ]);
  sit("open", false, 30, [examAnswer(1, "B")]);
});

describe("exams in the Mistake Log", () => {
  it("a finished exam is there in its own order, an open one is not", async () => {
    const log = await read();
    expect(log.map((s) => s.id)).toEqual(["e:done"]);
    expect(log[0]).toMatchObject({ mode: "exam", name: examName(2), score: 1240 });
    expect(log[0].asked.map((q) => [q.questionId, q.right])).toEqual([
      [qid(3), true],
      [qid(1), false],
      [qid(2), false],
    ]);
  });

  it("its misses, unanswered ones too, are mistakes to fix", async () => {
    const missed = missedSince(await read());
    expect([...missed.keys()].sort()).toEqual([qid(1), qid(2)]);
  });

  it("no exam question is ever offered in Chat, not even one bookmarked", async () => {
    tables.student_saved_questions = [1, 2, 3].map((n) => ({
      student_id: "student",
      question_id: qid(n),
      source: "bookmark",
    }));
    const sittings = await read();
    expect(sittings[0].asked.every((q) => q.bookmarked && q.exam)).toBe(true);
    expect(savedOf({ days: 1, now: 0, sittings } as unknown as Student)).toEqual([]);
  });

  it("only the newest few exams are sent", async () => {
    for (let i = 0; i < MAX_EXAMS + 2; i++) sit(`s${i}`, true, 40 + i, [examAnswer(1, "B")]);
    expect(await read()).toHaveLength(MAX_EXAMS);
  });
});
