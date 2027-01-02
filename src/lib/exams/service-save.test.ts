import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SittingRecord } from "./store";

// An exam save goes through one guarded statement (save_exam_answers, reliability sweep A5); these
// tests check what the service does with its answer. The statement itself is tested on Postgres
// (late-save.pg.test.ts).
const store = vi.hoisted(() => ({
  sittingById: vi.fn(),
  saveOpenAnswers: vi.fn(),
  writeResponses: vi.fn(),
  writeMarks: vi.fn(),
  readResponses: vi.fn(),
  savePlan: vi.fn(),
  skill72Tags: vi.fn(),
  loadForm: vi.fn(),
}));
const questions = vi.hoisted(() => ({ loadExamQuestions: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));
vi.mock("./questions", async (original) => ({ ...(await original<object>()), ...questions }));

import { ExamError, saveAnswers, submitModule } from "./service";
import { GRACE_SECONDS } from "./plan";

const Q1 = "00000000-0000-4000-8000-0000000000a1";
const Q2 = "00000000-0000-4000-8000-0000000000a2";
const STARTED = "2026-12-12T15:00:00Z";
const NOW = new Date("2026-12-12T15:10:00Z");

const sitting: SittingRecord = {
  id: "00000000-0000-4000-8000-00000000e001",
  studentId: "student",
  form: 3,
  timeZone: "America/Chicago",
  openedBy: "window",
  startedAt: STARTED,
  plan: {
    version: 1,
    rev: 0,
    form: 3,
    level: "standard",
    accommodation: 1,
    breakEndsAt: null,
    modules: [
      {
        key: "rw1",
        kind: "module1",
        questionIds: [Q1, Q2],
        trialIds: [],
        seconds: 1920,
        startedAt: STARTED,
        endedAt: null,
      },
      ...(["rw2", "m1", "m2"] as const).map((key) => ({
        key,
        kind: null,
        questionIds: [],
        trialIds: [],
        seconds: 1920,
        startedAt: null,
        endedAt: null,
      })),
    ],
  },
  completedAt: null,
  result: null,
  coins: 0,
};

const answer = (questionId: string, a: string) => ({
  questionId,
  answer: a,
  seconds: 30,
  changes: 1,
  flagged: false,
});
const send = () =>
  saveAnswers({
    studentId: "student",
    sittingId: sitting.id,
    module: "rw1",
    answers: [answer(Q1, "A"), answer(Q2, "B")],
    now: NOW,
  });

beforeEach(() => {
  vi.clearAllMocks();
  store.sittingById.mockResolvedValue(sitting);
  questions.loadExamQuestions.mockResolvedValue(new Map());
  // after grading, the next step routes Module 2: the tests stop there, the grading write made
  store.skill72Tags.mockResolvedValue(new Map());
  store.loadForm.mockRejectedValue(new Error("stop after grading"));
  store.savePlan.mockRejectedValue(new Error("stop after grading"));
});

describe("an exam save", () => {
  it("goes through the guarded statement, never the plain upsert", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 2 });
    await expect(send()).resolves.toEqual({ saved: 2 });
    expect(store.writeResponses).not.toHaveBeenCalled();
    expect(store.saveOpenAnswers).toHaveBeenCalledWith(
      expect.objectContaining({
        studentId: "student",
        sittingId: sitting.id,
        module: "rw1",
        now: NOW,
        graceSeconds: GRACE_SECONDS,
        rows: [
          expect.objectContaining({ question_id: Q1, position: 0, answer: "A", is_correct: null }),
          expect.objectContaining({ question_id: Q2, position: 1, answer: "B", is_correct: null }),
        ],
      })
    );
  });

  it("answers late when the database finds the module closed, as before", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "late", saved: 0 });
    await expect(send()).rejects.toMatchObject({ kind: "late" });
    await expect(send()).rejects.toBeInstanceOf(ExamError);
  });

  it("answers missing when the database finds no such sitting for the student", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "missing", saved: 0 });
    await expect(send()).rejects.toMatchObject({ kind: "missing" });
  });

  it("is refused, with no kind, when the module is open but its answers are graded already", async () => {
    // a submit that failed halfway: the screen must keep these answers and send them again
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 0 });
    const out = send();
    await expect(out).rejects.toThrow("Exam answers not saved");
    await expect(send()).rejects.not.toBeInstanceOf(ExamError);
  });

  it("sends one row per question, the last one sent", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 1 });
    await saveAnswers({
      studentId: "student",
      sittingId: sitting.id,
      module: "rw1",
      answers: [answer(Q1, "A"), answer(Q1, "C")],
      now: NOW,
    });
    const { rows } = store.saveOpenAnswers.mock.calls[0][0];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ question_id: Q1, answer: "C" });
  });
});

describe("a submit", () => {
  const submit = (a: string) =>
    submitModule({
      studentId: "student",
      userId: null,
      sittingId: sitting.id,
      module: "rw1",
      answers: [answer(Q1, a)],
      now: NOW,
    });
  const graded = (a: string) => ({
    module: "rw1" as const,
    position: 0,
    question_id: Q1,
    answer: a,
    is_correct: true,
    trial: false,
    seconds: 30,
    changes: 1,
    flagged: false,
  });

  it("saves through the guarded statement, never the plain upsert", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 1 });
    store.readResponses.mockResolvedValue([]);
    await expect(submit("A")).rejects.toThrow("stop after grading");
    expect(store.saveOpenAnswers).toHaveBeenCalledTimes(1);
    // the only plain write is the grading write, after the guarded save
    expect(store.writeResponses).toHaveBeenCalledTimes(1);
    expect(store.writeResponses.mock.calls[0][1][0]).toMatchObject({
      question_id: Q1,
      answer: "A",
    });
  });

  it("after a submit that failed halfway, grades the answer the student changed since", async () => {
    // the first submit graded "A" and then failed before closing the module; the student chose "B"
    store.readResponses.mockResolvedValue([graded("A")]);
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 0 });
    await expect(submit("B")).rejects.toThrow("stop after grading");
    const rows = store.writeResponses.mock.calls[0][1];
    expect(rows.find((r: { question_id: string }) => r.question_id === Q1)).toMatchObject({
      answer: "B",
    });
  });

  it("grades the answer given last when another device changed it since (reliability A9)", async () => {
    // this tab still holds A, given at 3:01; the phone saved B, given at 3:05
    store.readResponses.mockResolvedValue([
      { ...graded("B"), is_correct: null, answered_at: "2026-12-12T15:05:00+00:00" },
    ]);
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 1 });
    const send = (at: string) =>
      submitModule({
        studentId: "student",
        userId: null,
        sittingId: sitting.id,
        module: "rw1",
        answers: [{ ...answer(Q1, "A"), answeredAt: at }],
        now: NOW,
      });
    await expect(send("2026-12-12T15:01:00.000Z")).rejects.toThrow("stop after grading");
    expect(store.writeResponses.mock.calls[0][1]).toEqual([]);
    expect(store.writeMarks.mock.calls[0][1][0]).toMatchObject({ question_id: Q1, answer: "B" });
    await expect(send("2026-12-12T15:06:00.000Z")).rejects.toThrow("stop after grading");
    expect(store.writeResponses.mock.calls[1][1][0]).toMatchObject({ answer: "A" });
  });

  it("lays nothing over when another tab closed the module meanwhile", async () => {
    const closed = structuredClone(sitting);
    closed.plan.modules[0].endedAt = "2026-12-12T15:09:00Z";
    store.sittingById.mockResolvedValueOnce(sitting).mockResolvedValue(closed);
    store.saveOpenAnswers.mockResolvedValue({ state: "late", saved: 0 });
    store.readResponses.mockResolvedValue([graded("A")]);
    await submit("B").catch(() => undefined);
    for (const call of store.writeResponses.mock.calls)
      expect(call[1].find((r: { question_id: string }) => r.question_id === Q1)?.answer).not.toBe(
        "B"
      );
  });
});
