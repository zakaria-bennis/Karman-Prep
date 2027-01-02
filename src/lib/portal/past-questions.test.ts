// The Mistake Log's list is sent without its questions' words, and the words are read when they are looked at.
// Together they are exactly what the whole list gives (a tutor's view), and nobody is ever handed a question
// from another student, or from an exam still being taken. Invented questions only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { memorySupabase } from "@/test/memory-supabase";
import { SKILLS72 } from "@/lib/skills/ids72";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/generator/gate", () => ({ servableOnly: <T>(q: T) => q }));
vi.mock("@/lib/bank/skills72-read", () => ({
  loadSkill72OfQuestions: async (_db: unknown, ids: string[]) =>
    new Map(ids.map((id) => [id, SKILLS72[0].name])),
}));
import { readSittings } from "./mistakes";
import { readPastQuestions } from "./past-questions";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();
const text = (n: number) => ({
  id: uuid(n),
  subject: "math",
  answer_format: "multiple_choice",
  question_text: `Invented question ${n}`,
  passage: n % 2 ? `Invented passage ${n}` : null,
  answer_choices: ["A", "B", "C", "D"].map((letter, i) => ({
    letter,
    choice_text: `${n * 10 + i} apples`,
  })),
});
const why = (n: number) => ({
  explanation_text: `Choice B is right for ${n}.`,
  explanation_per_choice: { A: "low", B: "right", C: "high", D: "off" },
  explanation_parts: { v: 1, n },
});
const inBank = (n: number) => ({
  ...text(n),
  ...why(n),
  question_text: `Bank words ${n}`,
  correct_answer: "B",
  pool: "practice",
  origin: "real",
});
type Copy = { student: ReturnType<typeof text>; [part: string]: unknown };
const copy = (n: number): Copy => ({
  student: text(n),
  answer: { correctAnswer: "B" },
  review: why(n),
  binding: { catalogSkillId: "an-invented-skill" },
});
const answer = (n: number, ordinal: number, given = "C") => ({
  question_id: uuid(n),
  skill_id: "",
  student_answer: given,
  is_correct: given === "B",
  response_time_seconds: 30 + n,
  answered_at: at(ordinal),
  ordinal,
});

/** public.answered_cards of a whole copy. */
const listedCopy = (n: number) => ({ q: uuid(n), k: null, d: 3, whole: true });

let tables: Record<string, Record<string, unknown>[]>;
const db = () => memorySupabase(tables).client as unknown as SupabaseClient;

const run = (id: number, of: string, form: object | null, numbers: number[], kept: number[]) => {
  tables.quiz_runs.push({
    id: uuid(id),
    student_id: of,
    kind: "practice-set",
    scope: null,
    form,
    started_at: at(id - 900),
    completed_at: at(id - 890),
    result: null,
    answered_snapshots: kept.map(copy),
    answered_cards: kept.map(listedCopy),
  });
  tables.quiz_run_responses.push(
    ...numbers.map((n, i) => ({ ...answer(n, i, "CBAD"[i % 4]), run_id: uuid(id) }))
  );
};
const exam = (id: number, of: string, done: boolean, numbers: number[]) => {
  tables.exam_sittings.push({
    id: uuid(id),
    student_id: of,
    form: 2,
    started_at: at(1),
    completed_at: done ? at(9) : null,
    result: done ? { total: 1240 } : null,
  });
  tables.exam_responses.push(
    ...numbers.map((n, position) => ({
      sitting_id: uuid(id),
      question_id: uuid(n),
      module: "m1",
      position,
      answer: position ? "B" : null,
      is_correct: position > 0,
      seconds: 50,
    }))
  );
};

beforeEach(() => {
  const bank = [1, 2, 3, 4, 5, 6, 7, 8, 9, 20, 21, 30, 31, 40].map(inBank);
  tables = {
    quiz_questions: bank,
    answer_choices: bank.flatMap((q) => q.answer_choices.map((c) => ({ ...c, question_id: q.id }))),
    quiz_runs: [],
    quiz_run_responses: [],
    catalog_practice_sessions: [],
    catalog_practice_responses: [],
    exam_sittings: [],
    exam_responses: [],
    student_saved_questions: [],
    daily_challenge_answers: [
      { student_id: "me", day: "2026-12-01", subject: "math", ...answer(40, 0), active_ms: 9000 },
      { student_id: "other", day: "2026-12-01", subject: "math", ...answer(40, 0, "A") },
    ],
  };
  // shuffled by the player, with one question whose copy the run did not keep
  run(901, "me", { play: { mode: "set" } }, [1, 2, 3, 4], [1, 2, 3]);
  // an older set, in the question's own order
  run(902, "me", null, [5, 6], [5, 6]);
  run(903, "other", { play: { mode: "set" } }, [7, 8], [7, 8]);
  exam(950, "me", true, [20, 21]);
  exam(951, "me", false, [30, 31]);
  exam(952, "other", true, [20, 21]);
  tables.catalog_practice_sessions.push({
    id: uuid(970),
    student_id: "me",
    skill_id: "an-invented-skill",
    started_at: at(2),
    answered_snapshots: [copy(9)],
  });
  tables.catalog_practice_responses.push({ ...answer(9, 0), session_id: uuid(970) });
});

const CHICAGO = "America/Chicago";

describe("a light list and its questions", () => {
  it("are together what the whole list is", async () => {
    const whole = (await readSittings(db(), "me"))(() => 0, CHICAGO);
    const light = (await readSittings(db(), "me", undefined, { light: true }))(() => 0, CHICAGO);
    const listed = light.flatMap((s) => s.asked);
    expect(listed).toHaveLength(10);
    // the words and the pick are not in it, nor anything of the question
    expect(listed.every((q) => !("sample" in q) && !("picked" in q))).toBe(true);
    expect(JSON.stringify(light)).not.toMatch(/Invented|Bank words|apples|right for/);
    const words = await readPastQuestions(
      db(),
      "me",
      listed.map((q) => q.id)
    );
    expect(
      light.map((s) => ({ ...s, asked: s.asked.map((q) => ({ ...q, ...words[q.id] })) }))
    ).toEqual(whole);
    // from the run's own copy where it kept one, and the bank where it did not
    expect(words[`r:${uuid(901)}:0`].sample.prompt).toBe("Invented question 1");
    expect(words[`r:${uuid(901)}:3`].sample.prompt).toBe("Bank words 4");
  });

  it("never hands over another student's question, or one of an exam still being taken", async () => {
    const asked = [
      `r:${uuid(903)}:0`,
      `e:${uuid(952)}:200`,
      `e:${uuid(951)}:200`,
      `e:${uuid(951)}:201`,
      `r:${uuid(901)}:9`,
      `d:2026-12-02:1`,
      "x:nonsense:1",
      `r:${uuid(901)}'),(:0`,
    ];
    expect(await readPastQuestions(db(), "me", asked)).toEqual({});
    // the same day's Challenge is each one's own answer
    const id = "d:2026-12-01:1";
    const [mine, theirs] = await Promise.all(
      ["me", "other"].map((who) => readPastQuestions(db(), who, [id]))
    );
    const given = (w: typeof mine) => w[id].sample.choices[w[id].picked];
    expect([given(mine), given(theirs)]).toEqual(["402 apples", "400 apples"]);
  });

  it("reads a question from the bank when its session's copy is not whole, and the others as they were", async () => {
    const run = tables.quiz_runs.find((r) => r.id === uuid(901))!;
    const [first, ...others] = [1, 2, 3].map(copy);
    // no answer, as a copy cut short; and one that is nothing at all
    run.answered_snapshots = [{ student: first.student }, null, ...others];
    const ids = [0, 1, 2].map((n) => `r:${uuid(901)}:${n}`);
    const words = await readPastQuestions(db(), "me", ids);
    expect(ids.map((id) => words[id]?.sample.prompt)).toEqual([
      "Bank words 1",
      "Invented question 2",
      "Invented question 3",
    ]);
    // the same as the whole list says
    const whole = (await readSittings(db(), "me"))(() => 0, CHICAGO).flatMap((s) => s.asked);
    for (const id of ids) expect(whole.find((q) => q.id === id)).toMatchObject(words[id]);
  });

  it("says a read failed, rather than that there is no such question", async () => {
    const down = memorySupabase(tables, { fails: (table) => table === "quiz_runs" });
    await expect(
      readPastQuestions(down.client as unknown as SupabaseClient, "me", [`r:${uuid(901)}:0`])
    ).rejects.toThrow();
  });
});
