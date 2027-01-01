// The Daily Challenge in the Mistake Log (founder, 2026-12-28): a day's answers are one sitting, a miss counts
// as a mistake to fix until it is answered right, and one still open today never shows. Invented questions only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Student } from "@/app/dashboard/student/_portal/progressData";
import { savedOf } from "@/app/dashboard/student/_portal/ChatQuestions";
import { fromReal, toFix } from "@/app/dashboard/student/_portal/mistakeLogData";
import { memorySupabase } from "@/test/memory-supabase";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/generator/gate", () => ({ servableOnly: <T>(q: T) => q }));
const SKILL = SKILLS72.find((s) => s.section === "Math")!;
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_db: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, SKILL.name])),
}));

import { seedOf } from "@/lib/play/server/shuffle-seed";
import { readSittings } from "./mistakes";

const qid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const question = (n: number) => ({
  id: qid(n),
  pool: "practice",
  origin: "real",
  subject: "math",
  question_text: `Invented question ${n}`,
  correct_answer: "A",
  explanation_text: "Because.",
});
const challenge = (n: number, day: number, subject: string, answer: string) => ({
  day: `2026-12-0${day}`,
  subject,
  student_id: "student",
  question_id: qid(n),
  student_answer: answer,
  is_correct: answer === "A",
  answered_at: `2026-12-0${day}T18:0${n}:00Z`,
  active_ms: 42_000,
});
let tables: Record<string, Record<string, unknown>[]>;
/** Days from December 1; today is December 3. */
const read = async () =>
  (await readSittings(memorySupabase(tables).client as unknown as SupabaseClient, "student"))(
    (at) => Number(at.slice(8, 10)) - 1,
    "America/Chicago"
  );
const left = async () => toFix(fromReal(await read()).flatMap((s) => s.asked));

beforeEach(() => {
  tables = {
    catalog_practice_sessions: [],
    quiz_runs: [],
    student_saved_questions: [],
    exam_sittings: [],
    // 5 is today's other question, not answered yet
    quiz_questions: [1, 2, 3, 4, 5].map(question),
    answer_choices: [1, 2, 3, 4, 5].flatMap((n) =>
      ["A", "B"].map((letter) => ({ question_id: qid(n), letter, choice_text: letter }))
    ),
    daily_challenge_answers: [
      challenge(1, 2, "math", "B"),
      challenge(2, 2, "reading", "A"),
      challenge(3, 3, "math", "B"),
      { ...challenge(4, 3, "math", "B"), student_id: "someone-else" },
    ],
  };
});

describe("the Challenge in the Mistake Log", () => {
  it("is one sitting a day, newest first, with only what this student has answered", async () => {
    const log = await read();
    expect(log.map((s) => [s.id, s.mode, s.name])).toEqual([
      ["d:2026-12-03", "challenge", "Challenge question"],
      ["d:2026-12-02", "challenge", "Challenge question"],
    ]);
    expect(log.map((s) => s.asked.map((q) => [q.questionId, q.right]))).toEqual([
      [[qid(3), false]],
      [
        [qid(2), true],
        [qid(1), false],
      ],
    ]);
    expect(log[1].asked[1]).toMatchObject({ skill: SKILL.name, seconds: 42, picked: 1 });
    // the one still open today is nowhere in what the page is sent
    expect(JSON.stringify(log)).not.toContain(qid(5));
  });

  it("shuffles as the quiz did, and leaves the runs of the older pages in their own order", async () => {
    tables.quiz_runs = [{ play: { mode: "set" } }, {}].map((form, n) => ({
      id: `r${n}`,
      student_id: "student",
      kind: "practice-set",
      form,
      answered_snapshots: [],
      started_at: "2026-12-03T20:00:00Z",
    }));
    tables.quiz_run_responses = ["r0", "r1"].map((run_id) => ({
      run_id,
      question_id: qid(1),
      skill_id: "",
      student_answer: "A",
      is_correct: true,
      response_time_seconds: 30,
      answered_at: "2026-12-03T20:01:00Z",
      ordinal: 0,
    }));
    const seeds = Object.fromEntries((await read()).map((s) => [s.id, s.seed]));
    const seed = seedOf("student");
    expect(seeds).toEqual({
      "r:r0": seed,
      "r:r1": undefined,
      "d:2026-12-03": seed,
      "d:2026-12-02": seed,
    });
  });

  it("counts a miss in Fix mistakes until a review has it right", async () => {
    expect(await left()).toEqual({ left: [qid(3), qid(1)], fixed: 0 });
    tables.quiz_runs = [
      {
        id: "r1",
        student_id: "student",
        kind: "practice-set",
        form: { play: { mode: "review" } },
        answered_snapshots: [],
        started_at: "2026-12-03T20:00:00Z",
      },
    ];
    tables.quiz_run_responses = [
      {
        run_id: "r1",
        question_id: qid(1),
        skill_id: "",
        student_answer: "A",
        is_correct: true,
        response_time_seconds: 30,
        answered_at: "2026-12-03T20:01:00Z",
        ordinal: 0,
      },
    ];
    expect(await left()).toEqual({ left: [qid(3)], fixed: 1 });
  });

  it("never offers today's question in Chat: a classmate's may still be open", async () => {
    tables.student_saved_questions = [1, 3].map((n) => ({
      student_id: "student",
      question_id: qid(n),
      source: "bookmark",
    }));
    const student = { days: 2, now: 0, sittings: await read() } as unknown as Student;
    expect(savedOf(student).map((q) => q.id)).toEqual([qid(1)]);
  });
});
