import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import type { Access } from "./service";
import type { FormItems } from "./plan";

// Starting a sitting: never on a short module or a question hidden from the bank, and never across a
// rebuild. Invented ids only.
const store = vi.hoisted(() => ({
  formNumbers: vi.fn(),
  sittingsOf: vi.fn(),
  studentFacts: vi.fn(),
  loadForm: vi.fn(),
  formBuiltAt: vi.fn(),
  insertSitting: vi.fn(),
  deleteSitting: vi.fn(),
  findSitting: vi.fn(),
}));
const questions = vi.hoisted(() => ({ unservableIds: vi.fn(), loadExamQuestions: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));
vi.mock("./questions", async (original) => ({ ...(await original<object>()), ...questions }));

import { startExam } from "./service";

const SATURDAY = new Date("2026-11-28T15:00:00Z");
const TUESDAY = new Date("2026-12-01T15:00:00Z");
const pro: Access = { testSwitch: false, planId: "pro", limit: QUESTION_BANK.proTests };

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${i}`);
const part = (prefix: string, n: number) => {
  const questionIds = ids(prefix, n);
  return { questionIds, trialIds: questionIds.slice(5, 7) };
};
const whole = (): FormItems => ({
  reading: { module1: part("r1", 27), easier: part("re", 27), harder: part("rh", 27) },
  math: { module1: part("m1", 22), easier: part("me", 22), harder: part("mh", 22) },
});

const start = (now = SATURDAY) =>
  startExam({ studentId: "student", form: 1, access: pro, timeZone: null, now });

beforeEach(() => {
  vi.clearAllMocks();
  store.formNumbers.mockResolvedValue([99, ...Array.from({ length: 20 }, (_, i) => i + 1)]);
  // the placement exam is done, so exam 1 is next
  store.sittingsOf.mockResolvedValue([
    {
      id: "s99",
      studentId: "student",
      form: 99,
      timeZone: "America/New_York",
      openedBy: "window",
      startedAt: SATURDAY.toISOString(),
      plan: { modules: [] },
      completedAt: SATURDAY.toISOString(),
      result: null,
      coins: 0,
    },
  ]);
  store.studentFacts.mockResolvedValue({
    timeZone: "America/New_York",
    accommodation: 1,
    examPasses: 1,
  });
  store.loadForm.mockResolvedValue({ form: 1, level: "standard", items: whole() });
  store.formBuiltAt.mockResolvedValue("2026-12-06T10:00:00Z");
  store.insertSitting.mockResolvedValue("sitting-1");
  store.findSitting.mockResolvedValue(null);
  questions.unservableIds.mockResolvedValue([]);
});

describe("starting an exam", () => {
  it("does not start when a module is short", async () => {
    const items = whole();
    items.reading.harder.questionIds.pop();
    store.loadForm.mockResolvedValue({ form: 1, level: "standard", items });
    await expect(start()).rejects.toMatchObject({ kind: "missing" });
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("does not start when a question has been hidden from the bank", async () => {
    questions.unservableIds.mockResolvedValue(["rh-3"]);
    await expect(start()).rejects.toMatchObject({ kind: "missing" });
    expect(questions.unservableIds.mock.calls[0][0]).toHaveLength(3 * 27 + 3 * 22);
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("does not start when the exam was rebuilt while it was being read", async () => {
    store.formBuiltAt
      .mockResolvedValueOnce("2026-12-06T10:00:00Z")
      .mockResolvedValue("2026-12-07T09:00:00Z");
    await expect(start()).rejects.toMatchObject({ kind: "state" });
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("takes back a sitting started just as a rebuild committed", async () => {
    store.formBuiltAt
      .mockResolvedValueOnce("2026-12-06T10:00:00Z")
      .mockResolvedValueOnce("2026-12-06T10:00:00Z")
      .mockResolvedValue("2026-12-07T09:00:00Z");
    await expect(start()).rejects.toMatchObject({ kind: "state" });
    expect(store.insertSitting).toHaveBeenCalledTimes(1);
    expect(store.deleteSitting).toHaveBeenCalledWith("sitting-1");
  });

  it("keeps a sitting paid for with an Exam pass, so the pass is never lost", async () => {
    store.formBuiltAt
      .mockResolvedValueOnce("2026-12-06T10:00:00Z")
      .mockResolvedValueOnce("2026-12-06T10:00:00Z")
      .mockResolvedValue("2026-12-07T09:00:00Z");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await start(TUESDAY).catch(() => undefined);
    expect(store.insertSitting.mock.calls[0][0].openedBy).toBe("pass");
    expect(store.deleteSitting).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("starts a whole exam with every question live, once", async () => {
    await start().catch(() => undefined);
    expect(store.insertSitting).toHaveBeenCalledTimes(1);
    expect(store.deleteSitting).not.toHaveBeenCalled();
  });
});
