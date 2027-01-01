import { beforeEach, describe, expect, it, vi } from "vitest";

/** Practice hands back an answer that is right but too short, and keeps nothing; the next try is graded.
 *  Graded at the end (an exam, a time trial), the same answer is marked as the SAT marks it. */
const m = vi.hoisted(() => ({
  run: null as Record<string, unknown> | null,
  saved: [] as { questionId: string; isCorrect: boolean; studentAnswer: string }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database call is expected");
  },
}));
vi.mock("./run-store", () => ({
  getOwnedRun: async () => m.run,
  getRunToAnswer: async () => ({
    run: m.run,
    responses: [...m.saved],
    levels: new Map(),
    pace: [0, 0, 0],
    seen: new Map(),
  }),
  loadResponses: async () => [...m.saved],
  insertResponses: async (_id: string, rows: typeof m.saved) => void m.saved.push(...rows),
  insertResponsesReturning: async (_id: string, rows: typeof m.saved) => (
    m.saved.push(...rows),
    rows
  ),
  updateRun: async () => undefined,
  answeredInRuns: async () => new Map(),
  tokensForRun: async () => 0,
}));
vi.mock("@/lib/levels/server", () => ({
  loadStoredLevels: async () => new Map(),
  saveLevels: async () => undefined,
  skillStateOf: () => undefined,
}));
const points = vi.hoisted(() => ({ awardForAnswer: vi.fn(async () => 10) }));
vi.mock("@/lib/quiz/points", () => points);
vi.mock("./plan-gate", () => ({
  assertQuestionsLeft: async () => ({ questionsLeft: null, questionLimit: null, maxDifficulty: 7 }),
  assertNotProOnly: () => undefined,
}));

import { approvedCatalogEvidence, catalogQuestion } from "../../../tests/fixtures/approved-catalog";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { gradeAgainst } from "./run-view";
import { answerQuestion } from "./runs";
import type { RunView } from "./run-types";

const RUN = "00000000-0000-4000-8000-0000000000f1";
const ID = (n: number) => `ffffffff-0000-4000-8000-00000000000${n}`;
const snapshots = [ID(1), ID(2)].map((id) => {
  const question = {
    ...catalogQuestion(id),
    answer_format: "numeric_entry",
    correct_answer: "14/19",
    numeric_tolerance: 0,
    question_text: `Invented question ${id}`,
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence(`stable-${id}`);
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return buildCatalogDeliverySnapshot(question, evidence);
});
const answer = (text: string) =>
  answerQuestion("kid", { runId: RUN, questionId: ID(1), answer: text, seconds: 9 });

beforeEach(() => {
  m.saved = [];
  points.awardForAnswer.mockClear();
  m.run = {
    id: RUN,
    studentId: "kid",
    kind: "domain-quiz",
    runKey: "domain-quiz:invented",
    scope: "algebra",
    form: {
      title: "Invented quiz",
      grading: "instant",
      sections: [
        {
          key: "main",
          title: "Invented",
          subject: "math",
          seconds: null,
          questionIds: [ID(1), ID(2)],
        },
      ],
    },
    snapshots,
    sequence: [ID(1), ID(2)],
    startedAt: "2026-12-25T10:00:00Z",
    completedAt: null,
    result: null,
  };
});

describe("an answer that is right but too short", () => {
  it("is handed back in practice with nothing kept, and the next try is graded", async () => {
    for (const short of ["0.74", ".73"]) expect(await answer(short)).toEqual({ close: true });
    expect(m.saved).toEqual([]);
    expect(points.awardForAnswer).not.toHaveBeenCalled();
    expect(await answer(".7368")).toMatchObject({ review: { isCorrect: true } });
    expect(m.saved).toMatchObject([{ studentAnswer: ".7368", isCorrect: true }]);
  });

  it("is not how a wrong answer is met", async () => {
    expect(await answer("0.71")).toMatchObject({ review: { isCorrect: false } });
    expect(m.saved).toHaveLength(1);
    // already graded: a second one, even a close one, changes nothing
    expect(await answer("0.74")).toMatchObject({ review: { isCorrect: false } });
  });

  it("is marked as the SAT marks it where grading waits for the end", () => {
    expect(
      ["0.74", ".737", "0.737", ".7368", "14/19"].map((a) => gradeAgainst(a, snapshots[0]))
    ).toEqual([false, true, true, true, true]);
  });
});

it("an answer that was saved a moment ago still gives the next question, in a set that picks as it goes", async () => {
  const form = m.run!.form as Record<string, unknown>;
  const adaptive = { size: 2, skillId: "x", startDifficulty: 3, maxDifficulty: 7 };
  m.run = { ...m.run, form: { ...form, adaptive }, sequence: [ID(1)] };
  m.saved = [{ questionId: ID(1), isCorrect: true, studentAnswer: ".7368" }];
  const said = (await answer(".7368")) as { view: RunView };
  expect(said.view.sections[0].questions.map((q) => q.id)).toEqual([ID(1), ID(2)]);
});
