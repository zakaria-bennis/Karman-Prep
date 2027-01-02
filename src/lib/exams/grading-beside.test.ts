// Another device saves an answer while the module is being graded. It was told "saved", and the grading wrote the
// empty answer it had read over it (blind test, 2027-01-01). Invented questions.
import { beforeEach, expect, it, vi } from "vitest";
import type { PlannedModule } from "./plan";
import type { ExamQuestion } from "./questions";
import type { ResponseRow, SittingRecord } from "./store";

const m = vi.hoisted(() => ({
  rows: new Map<string, Record<string, unknown>>(),
  /** What the other device does right after the answers were read. */
  beside: null as null | (() => void),
}));
vi.mock("./store", () => ({
  readResponses: async () => {
    const read = [...m.rows.values()].map((r) => ({ ...r }));
    m.beside?.();
    m.beside = null;
    return read;
  },
  writeResponses: async (_: string, rows: ResponseRow[]) =>
    rows.forEach((r) => m.rows.set(r.question_id, { ...m.rows.get(r.question_id), ...r })),
  writeMarks: async (_: string, rows: ResponseRow[]) =>
    rows.forEach(({ question_id, is_correct, trial, module, position }) =>
      m.rows.set(question_id, {
        ...(m.rows.get(question_id) ?? { answer: null, answered_at: null, seconds: 0 }),
        ...{ question_id, is_correct, trial, module, position },
      })
    ),
  skill72Tags: async () => new Map(),
}));
vi.mock("@/lib/assembler/run-view", () => ({ gradeAgainst: (a: string) => a === "right" }));
vi.mock("./learning-hold", () => ({ scoredAs: (_: number, e: unknown) => e }));

import { gradeModule } from "./grading";

const part = { key: "m2", questionIds: ["q1", "q2"], trialIds: [] } as unknown as PlannedModule;
const read = async () =>
  new Map(["q1", "q2"].map((id) => [id, { snapshot: {}, engine: {} } as unknown as ExamQuestion]));
const row = (id: string, answer: string, at: string) => ({
  ...{ module: "m2", position: 0, question_id: id, answer, is_correct: null, trial: false },
  ...{ seconds: 9, changes: 1, flagged: false, answered_at: at },
});
const grade = (latest: ResponseRow[] = []) =>
  gradeModule({ id: "s", form: 3 } as SittingRecord, part, read, latest);

beforeEach(() => m.rows.clear());

it("keeps and grades an answer another device saves while it grades", async () => {
  m.beside = () => m.rows.set("q2", row("q2", "right", "2027-01-01T10:00:00.000Z"));
  const answers = await grade();
  expect(m.rows.get("q2")).toMatchObject({ answer: "right", is_correct: true, seconds: 9 });
  expect(answers.map((a) => [a.answered, a.correct])).toEqual([
    [false, false],
    [true, true],
  ]);
});

it("grades the newer answer of the two", async () => {
  m.rows.set("q1", row("q1", "right", "2027-01-01T09:00:00.000Z"));
  m.beside = () => m.rows.set("q1", row("q1", "wrong", "2027-01-01T10:00:00.000Z"));
  const answers = await grade();
  expect(m.rows.get("q1")).toMatchObject({ answer: "wrong", is_correct: false });
  expect(answers[0].correct).toBe(false);
});

it("writes the hand-in's own answers that are not saved yet", async () => {
  const answers = await grade([row("q1", "right", "2027-01-01T10:00:00.000Z") as ResponseRow]);
  expect(m.rows.get("q1")).toMatchObject({ answer: "right", is_correct: true });
  expect(answers[0].correct).toBe(true);
});
