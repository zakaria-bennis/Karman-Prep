import { beforeEach, describe, expect, it, vi } from "vitest";

/** A press of Hint is noted on the run by the server, for the open question of the student's own practice
 *  only, and the answer after it is saved as given with a hint even when the page forgot. Invented text. */
const m = vi.hoisted(() => ({
  run: null as Record<string, unknown> | null,
  saved: [] as { questionId: string; usedHint: boolean }[],
  noted: [] as [string, number][],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database call is expected");
  },
}));
vi.mock("./run-store", () => ({
  getOwnedRun: async (_id: string, student: string) => (student === "kid" ? m.run : null),
  getRunToAnswer: async () => ({
    run: m.run,
    responses: [...m.saved],
    levels: new Map(),
    pace: [0, 0, 0],
    seen: new Map(),
  }),
  loadResponses: async () => [...m.saved],
  noteHintTaken: async (_run: unknown, id: string, count: number) => {
    m.noted.push([id, count]);
    return true;
  },
  insertResponses: async (_id: string, rows: typeof m.saved) => void m.saved.push(...rows),
  insertResponsesReturning: async (_id: string, rows: typeof m.saved) => (
    m.saved.push(...rows),
    rows
  ),
  updateRun: async () => undefined,
  tokensForRun: async () => 0,
}));
vi.mock("@/lib/levels/server", () => ({
  loadStoredLevels: async () => new Map(),
  saveLevels: async () => undefined,
  skillStateOf: () => undefined,
}));
vi.mock("@/lib/quiz/points", () => ({ awardForAnswer: async () => 10 }));
vi.mock("./plan-gate", () => ({
  assertQuestionsLeft: async () => ({ questionsLeft: null, questionLimit: null, maxDifficulty: 7 }),
  assertNotProOnly: () => undefined,
}));

import { approvedCatalogEvidence, catalogQuestion } from "../../../tests/fixtures/approved-catalog";
import { buildCatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { takeHint } from "./run-hints";
import type { RunRecord } from "./run-types";
import { buildView } from "./run-view";
import { answerQuestion } from "./runs";

const RUN = "00000000-0000-4000-8000-0000000000f1";
const ID = (n: number) => `ffffffff-0000-4000-8000-00000000000${n}`;
function snapshotOf(id: string) {
  const question = {
    ...catalogQuestion(id),
    hint: "Count the pears before the apples.",
    explanation_parts: {
      v: 2,
      parts: {},
      wrong: [],
      steps: [{ say: "The pears stand on the left." }, { say: "So the total is known." }],
      next: "Count one kind first.",
    },
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence(`stable-${id}`);
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return buildCatalogDeliverySnapshot(question, evidence);
}
const snapshots = [snapshotOf(ID(1)), snapshotOf(ID(2))];
const run = (over: object = {}, form: object = {}) => ({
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
    ...form,
  },
  snapshots,
  sequence: [ID(1), ID(2)],
  startedAt: "2026-12-25T10:00:00Z",
  completedAt: null,
  result: null,
  ...over,
});
const take = (over: object = {}, student = "kid") =>
  takeHint(student, { runId: RUN, questionId: ID(1), count: 1, ...over });

beforeEach(() => {
  m.run = run();
  m.saved = [];
  m.noted = [];
});

describe("taking a hint", () => {
  it("brings every hint of the question and notes how many are open", async () => {
    const given = await take();
    expect(given).toMatchObject({ taken: 1 });
    expect(given.hints.map((h) => h.say)).toEqual([
      "Count the pears before the apples.",
      "The pears stand on the left.",
    ]);
    // never more than there are
    expect((await take({ count: 3 })).taken).toBe(2);
    expect(m.noted).toEqual([
      [ID(1), 1],
      [ID(1), 2],
    ]);
  });

  it("is only for the open question of the student's own practice", async () => {
    await expect(take({ questionId: ID(2) })).rejects.toThrow("not next");
    await expect(take({}, "someone else")).rejects.toThrow("unavailable");
    for (const other of [
      run({ completedAt: "2026-12-25T11:00:00Z" }),
      run({ kind: "daily-ten" }),
      run({}, { grading: "end" }),
    ]) {
      m.run = other;
      await expect(take()).rejects.toThrow("unavailable");
    }
    expect(m.noted).toEqual([]);
  });

  it("an answer after a reload still counts as given with a hint", async () => {
    m.run = run({ hintsTaken: { [ID(1)]: 1 } });
    const answer = { answer: "A", usedHint: false, seconds: 9, runId: RUN };
    await answerQuestion("kid", { ...answer, questionId: ID(1) });
    await answerQuestion("kid", { ...answer, questionId: ID(2) }).catch(() => undefined);
    expect(m.saved.map((r) => r.usedHint)).toEqual([true, false]);
  });

  it("a reloaded page gets back the hints that were open, on that question only", () => {
    const at = (over: object, form = {}) => buildView(run(over, form) as unknown as RunRecord, []);
    expect(at({ hintsTaken: { [ID(1)]: 2 } }).hints?.[ID(1)]).toMatchObject({ taken: 2 });
    expect(at({ hintsTaken: { [ID(2)]: 2 } }).hints).toBeUndefined();
    expect(at({}).hints).toBeUndefined();
    expect(at({ hintsTaken: { [ID(1)]: 1 } }, { grading: "end" }).hints).toBeUndefined();
  });
});
