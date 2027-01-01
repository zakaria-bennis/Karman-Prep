// A quiz keeps a card for each question and reads the words when it shows them (run-cards.ts, run-questions.ts):
// what the student sees is what a whole copy gave, an older run's copies are read as they were, and the reply to
// an answer holds only what the screen lacks.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { RunRecord, RunResponse } from "./run-types";

const asked = vi.hoisted(() => ({ bank: new Map<string, unknown>(), calls: [] as unknown[] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: { p_ids: string[]; p_times: string[] }) => {
      asked.calls.push([name, args]);
      return {
        error: null,
        data: args.p_ids.flatMap((id, i) =>
          asked.bank.has(id) ? [{ n: i + 1, question: asked.bank.get(id) }] : []
        ),
      };
    },
  }),
}));

import { asCard, familyOf, fromSaved, isRead, keptCards, toSaved, toSavedAgain } from "./run-cards";
import { questionOf, readAllWords, withQuestions } from "./run-questions";
import { drawRun } from "./run-draw";
import { buildView, gradeAgainst } from "./run-view";
import { joinView } from "./join-view";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const student = (n: number) => ({
  id: uuid(n),
  node_id: null,
  question_text: `Invented question ${n}`,
  question_type: "multiple_choice",
  difficulty: "medium",
  difficulty_level: 3,
  answer_format: n === 3 ? "numeric_entry" : "multiple_choice",
  hint: null,
  image_url: null,
  image_alt: null,
  subject: "math",
  topic_cluster: "Algebra",
  display_order: 0,
  passage_intro: null,
  passage: null,
  passage_a: null,
  passage_b: null,
  figure_kind: null,
  figure_table_data: null,
  figure_chart_data: null,
  figure_geometry_data: null,
  answer_choices: [
    {
      id: uuid(100 + n),
      question_id: uuid(n),
      letter: "A",
      choice_text: "One",
      choice_table_data: null,
    },
  ],
});
const key = (n: number) => ({
  correct_answer: n === 3 ? "0.25" : "A",
  numeric_tolerance: null,
  explanation_text: `Because of ${n}`,
  explanation_per_choice: { A: "Right." },
  desmos_strategy: null,
});
const copy = (n: number): CatalogDeliverySnapshot =>
  ({
    binding: {
      questionId: uuid(n),
      stableQuestionId: `s${n}`,
      catalogSkillId: "skill",
      payloadSha256: "a",
    },
    student: student(n),
    answer: {
      correctAnswer: key(n).correct_answer,
      numericTolerance: null,
      reviewedNumericAnswers: n === 3 ? ["1/2", "0.25"] : null,
      answerFormat: student(n).answer_format,
    },
    review: {
      explanation_text: key(n).explanation_text,
      explanation_per_choice: key(n).explanation_per_choice,
      desmos_strategy: null,
    },
    evidence: {},
  }) as unknown as CatalogDeliverySnapshot;
const NUMBERS = [1, 2, 3, 4, 5];
const run = (snapshots: RunRecord["snapshots"]): RunRecord => ({
  id: uuid(900),
  studentId: "me",
  kind: "practice-set",
  runKey: "k",
  scope: null,
  form: {
    title: "A set",
    grading: "instant",
    sections: [{ key: "main", title: "A set", subject: "math", seconds: null, questionIds: [] }],
    adaptive: { size: 3, skillId: "skill", startDifficulty: 3, maxDifficulty: 7 },
  },
  snapshots,
  sequence: [1, 2, 3].map(uuid),
  startedAt: "2027-01-01T10:00:00Z",
  completedAt: null,
  result: null,
});
const answers = (count: number) =>
  [1, 2, 3]
    .slice(0, count)
    .map(
      (n, ordinal) =>
        ({ questionId: uuid(n), ordinal, isCorrect: true, studentAnswer: "A" }) as RunResponse
    );
const saved = () => fromSaved(JSON.parse(JSON.stringify(toSaved(NUMBERS.map(copy)))));

beforeEach(() => {
  asked.calls.length = 0;
  asked.bank = new Map(NUMBERS.map((n) => [uuid(n), { ...student(n), ...key(n) }]));
});

describe("a run that keeps cards", () => {
  it("is small, and holds no words or key", () => {
    const text = JSON.stringify(toSaved(NUMBERS.map(copy)));
    expect(text.length / NUMBERS.length).toBeLessThan(200);
    expect(text).not.toMatch(/Invented|Because|correct/);
  });

  it("draws what whole copies drew, and reads only the questions it shows", async () => {
    const whole = await drawRun(run(NUMBERS.map(copy)), answers(1));
    expect(asked.calls).toEqual([]);
    expect(await drawRun(run(saved()), answers(1))).toEqual(whole);
    expect(asked.calls).toEqual([
      [
        "questions_as_asked",
        { p_ids: [uuid(1), uuid(2)], p_times: Array(2).fill("2027-01-01T10:00:00Z") },
      ],
    ]);
  });

  it("grades by the key in the bank and the typed answers its review accepts", async () => {
    const typed = (await questionOf(run(saved()), uuid(3)))!;
    expect([gradeAgainst("1/2", typed), gradeAgainst("0.7", typed)]).toEqual([true, false]);
  });

  it("keeps two questions of the same wording apart without their words", () => {
    expect(saved().map(familyOf)).toEqual(NUMBERS.map((n) => familyOf(copy(n))));
  });

  it("never shows a question whose words were not read as if it were not there", () => {
    expect(() => buildView(run(saved()), [])).toThrow("words were not read");
  });

  it("leaves out a question that is gone, as a missing copy always was", async () => {
    asked.bank.delete(uuid(1));
    const view = await drawRun(run(saved()), answers(1));
    expect(view.sections[0].questions.map((q) => q.id)).toEqual([uuid(2)]);
  });
});

describe("a finished run", () => {
  it("keeps the questions it asked, and still draws the same", async () => {
    const done = { ...run(saved()), completedAt: "2027-01-01T11:00:00Z" };
    const kept = keptCards(done, answers(3))!;
    expect(kept.map((c) => c.q)).toEqual([1, 2, 3].map(uuid));
    const again = { ...done, snapshots: fromSaved(kept) };
    expect(await drawRun(again, answers(3))).toEqual(await drawRun(done, answers(3)));
  });

  it("never touches whole copies, nor writes what would not change", () => {
    expect(keptCards(run(NUMBERS.map(copy)), answers(3))).toBeUndefined();
    expect(keptCards(run(saved().slice(0, 3)), answers(3))).toBeUndefined();
  });
});

describe("an older run's whole copies", () => {
  it("are read without the bank, and written back as they were", async () => {
    const old = fromSaved(NUMBERS.map(copy));
    const more = [...old, asCard(copy(4))];
    expect((await withQuestions(run(old))).snapshots).toEqual(NUMBERS.map(copy));
    expect(asked.calls).toEqual([]);
    expect(toSavedAgain(more)).toEqual([...NUMBERS.map(copy), ...toSaved([copy(4)])]);
  });

  it("stand beside newer ones in a list", async () => {
    const rows = [
      { started_at: "2026-12-01T00:00:00Z", snapshots: [copy(1)] },
      { started_at: "2027-01-02T00:00:00Z", snapshots: toSaved([copy(2), copy(3)]) },
    ];
    const read = await readAllWords(
      (await import("@/lib/supabase/server")).createAdminClient() as never,
      rows
    );
    expect(read.map((r) => r.snapshots.map((s) => s.student.question_text))).toEqual([
      ["Invented question 1"],
      ["Invented question 2", "Invented question 3"],
    ]);
    expect(asked.calls).toHaveLength(1);
  });
});

describe("the reply to an answer", () => {
  it("holds only what the screen lacks, and joined is the whole view", async () => {
    let screen = await drawRun(run(saved()), []);
    for (const done of [1, 2, 3]) {
      const have = screen.sections[0].questions.length;
      const reply = await drawRun(run(saved()), answers(done), have);
      expect(reply.sections[0].questions).toHaveLength(done < 3 ? 1 : 0);
      expect(Object.keys(reply.reviews)).toEqual([uuid(done)]);
      screen = joinView(screen, reply);
      expect(screen).toEqual(await drawRun(run(saved()), answers(done)));
    }
    expect(Object.values(screen.sections[0].questions).every((q) => q.question_text)).toBe(true);
  });

  it("is whole for a tab from before, which says nothing of what it has", async () => {
    const reply = await drawRun(run(saved()), answers(2), 0);
    expect(reply.from).toBeUndefined();
    expect(reply.sections[0].questions).toHaveLength(3);
    expect(joinView(reply, reply)).toBe(reply);
  });
});

it("a card is told from a question with words", () => {
  expect([asCard(copy(1)), copy(1)].map(isRead)).toEqual([false, true]);
});
