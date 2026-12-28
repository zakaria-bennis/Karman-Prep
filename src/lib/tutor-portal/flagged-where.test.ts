// A flagged question comes with the student's last answer wherever they gave it: a quiz, the Challenge or a
// finished exam. Invented questions and ids.
import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { memorySupabase } from "@/test/memory-supabase";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/generator/gate", () => ({ servableOnly: <T>(q: T) => q }));
const SKILL = SKILLS72.find((s) => s.section === "Math")!.name;
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_db: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, SKILL])),
}));

import { seedOf } from "@/lib/play/server/shuffle-seed";
import { choiceOrder } from "@/lib/quiz/shuffle";
import { loadFlagged } from "./flagged";

const Q = "00000000-0000-4000-8000-000000000001";
const LETTERS = ["A", "B", "C", "D"];
const TEXTS = ["3", "5", "7", "9"];
// a student whose shuffle moves the answer they picked
const student = Array.from({ length: 20 }, (_, i) => `student-${i}`).find(
  (id) => choiceOrder(seedOf(id), Q, [...LETTERS]).indexOf("C") !== 2
)!;
const order = choiceOrder(seedOf(student), Q, [...LETTERS]).map((l) => TEXTS[LETTERS.indexOf(l)]);

let tables: Record<string, Record<string, unknown>[]>;
const memory = () => memorySupabase(tables);
const read = async (db = memory()) =>
  (await loadFlagged(db.client as unknown as SupabaseClient, { clerkId: student, userId: "u" }))[0];

const inRun = (kind: string, mode: string | null, answer: string, day: number) => {
  tables.quiz_runs.push({
    id: `r${day}`,
    student_id: student,
    kind,
    form: mode ? { play: { mode } } : {},
  });
  tables.quiz_run_responses.push({
    run_id: `r${day}`,
    student_id: student,
    question_id: Q,
    student_answer: answer,
    is_correct: answer === "A",
    response_time_seconds: 30,
    answered_at: `2026-12-0${day}T18:00:00Z`,
    ordinal: 3,
  });
};
const inChallenge = (answer: string, day: number, who = student) =>
  tables.daily_challenge_answers.push({
    day: `2026-12-0${day}`,
    subject: "math",
    student_id: who,
    question_id: Q,
    student_answer: answer,
    is_correct: answer === "A",
    answered_at: `2026-12-0${day}T18:00:00Z`,
    active_ms: 42_000,
  });
const inExam = (answer: string, day: number | null) => {
  tables.exam_sittings.push({
    id: "e1",
    student_id: student,
    form: 4,
    completed_at: day ? `2026-12-0${day}T18:00:00Z` : null,
  });
  tables.exam_responses.push({
    sitting_id: "e1",
    student_id: student,
    question_id: Q,
    module: "m2",
    position: 6,
    answer,
    is_correct: answer === "A",
    seconds: 50,
  });
};

beforeEach(() => {
  tables = {
    flagged_questions: [
      {
        id: "f1",
        student_id: student,
        question_id: Q,
        node_id: "",
        flag_note: null,
        resolved: false,
        created_at: "2026-12-09T00:00:00Z",
      },
    ],
    quiz_questions: [
      {
        id: Q,
        pool: "practice",
        origin: "real",
        subject: "math",
        question_text: "Invented question",
        answer_format: "multiple_choice",
        correct_answer: "A",
        explanation_text: "Because.",
      },
    ],
    answer_choices: LETTERS.map((letter, i) => ({
      question_id: Q,
      letter,
      choice_text: TEXTS[i],
    })),
    quiz_runs: [],
    quiz_run_responses: [],
    daily_challenge_answers: [],
    exam_sittings: [],
    exam_responses: [],
    catalog_practice_responses: [],
  };
});

it("shows a Challenge question as the student saw it, with their own answer", async () => {
  inChallenge("C", 2);
  const { from, question: q } = await read();
  expect(from).toMatchObject({ mode: "challenge", number: 2 });
  expect(q!.sample.choices).toEqual(order);
  expect(q!.sample.choices[q!.picked]).toBe("7");
  expect(q!.sample.choices[q!.sample.answer]).toBe("3");
  expect(q).toMatchObject({ right: false, seconds: 42 });
});

it("names the quiz it was in", async () => {
  inRun("daily-ten", "daily", "C", 2);
  const daily = await read();
  expect(daily.from).toMatchObject({ mode: "daily", number: 4 });
  expect(daily.question!.sample.choices[daily.question!.picked]).toBe("7");
  inRun("time-trial", "trial", "A", 3);
  expect((await read()).from).toMatchObject({ mode: "trial" });
});

it("keeps an exam's own order and place", async () => {
  inExam("C", 4);
  const { from, question: q } = await read();
  expect(from).toMatchObject({ mode: "exam", number: 7 });
  expect(q!.sample.choices).toEqual(TEXTS);
  expect([q!.picked, q!.place]).toEqual([2, { module: 2, number: 7 }]);
});

it("reads no answer of an exam still being taken, nor anyone else's", async () => {
  inExam("C", null);
  inChallenge("C", 2, "someone-else");
  const { from, question: q } = await read();
  expect([from, q!.picked]).toEqual([null, -1]);
});

it("takes the last answer, wherever it was given, in few requests", async () => {
  inRun("practice-set", "set", "B", 2);
  inExam("D", 5);
  inChallenge("C", 3);
  const db = memory();
  expect((await read(db)).from?.mode).toBe("exam");
  expect(db.stats.requests).toBeLessThanOrEqual(6);
  inChallenge("C", 6);
  expect((await read()).from?.mode).toBe("challenge");
});
