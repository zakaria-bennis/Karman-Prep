import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SittingRecord } from "./store";

// An exam save goes through one guarded statement (save_exam_answers, reliability sweep A5); these
// tests check what the service does with its answer. The statement itself is tested on Postgres
// (late-save.pg.test.ts).
const store = vi.hoisted(() => ({
  sittingById: vi.fn(),
  saveOpenAnswers: vi.fn(),
  writeResponses: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));

import { ExamError, saveAnswers } from "./service";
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

  it("reads a save that changed nothing (every answer graded already) as saved, not as a failure", async () => {
    store.saveOpenAnswers.mockResolvedValue({ state: "saved", saved: 0 });
    await expect(send()).resolves.toEqual({ saved: 0 });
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
});
