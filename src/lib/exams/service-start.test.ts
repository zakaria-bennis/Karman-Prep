import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import type { Access } from "./list-types";
import type { FormItems } from "./plan";

// Starting a sitting: never on a short module or a question hidden from the bank, and never across a
// rebuild. Invented ids only.
const store = vi.hoisted(() => ({
  formNumbers: vi.fn(),
  sittingsOf: vi.fn(),
  openPicks: vi.fn(),
  completePicks: vi.fn(),
  studentFacts: vi.fn(),
  loadForm: vi.fn(),
  formBuiltAt: vi.fn(),
  insertSitting: vi.fn(),
  deleteSitting: vi.fn(),
  findSitting: vi.fn(),
  readResponses: vi.fn(),
}));
const questions = vi.hoisted(() => ({ unservableIds: vi.fn(), loadExamQuestions: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));
vi.mock("./questions", async (original) => ({ ...(await original<object>()), ...questions }));

import { startExam } from "./service";
import { formOfShown as E } from "./placement";

const NOW = new Date("2026-12-01T15:00:00Z");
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

const start = (now = NOW) =>
  startExam({ studentId: "student", form: E(1), access: pro, timeZone: null, now });

beforeEach(() => {
  vi.clearAllMocks();
  store.openPicks.mockResolvedValue([]);
  store.formNumbers.mockResolvedValue([99, ...Array.from({ length: 20 }, (_, i) => i + 1)]);
  // the placement exam is done, so exam 1 is next
  store.sittingsOf.mockResolvedValue([
    {
      id: "s99",
      studentId: "student",
      form: E(99),
      timeZone: "America/New_York",
      openedBy: "window",
      startedAt: NOW.toISOString(),
      plan: { modules: [] },
      completedAt: NOW.toISOString(),
      result: null,
      coins: 0,
    },
  ]);
  store.studentFacts.mockResolvedValue({
    userId: "user-1",
    timeZone: "America/New_York",
    accommodation: 1,
  });
  store.loadForm.mockResolvedValue({ form: E(1), level: "standard", items: whole() });
  store.formBuiltAt.mockResolvedValue("2026-12-06T10:00:00Z");
  store.insertSitting.mockImplementation(async (made) => ({
    id: "sitting-1",
    studentId: made.studentId,
    form: made.form,
    plan: made.plan,
    completedAt: null,
    result: null,
  }));
  questions.loadExamQuestions.mockResolvedValue(new Map());
  store.findSitting.mockResolvedValue(null);
  questions.unservableIds.mockResolvedValue([]);
});

describe("starting an exam", () => {
  it("does not start when a module is short", async () => {
    const items = whole();
    items.reading.harder.questionIds.pop();
    store.loadForm.mockResolvedValue({ form: E(1), level: "standard", items });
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

  it("starts a whole exam with every question live, once", async () => {
    const { view } = await start();
    expect(view).toMatchObject({ stage: "module", sittingId: "sitting-1", module: { key: "rw1" } });
    expect(store.insertSitting).toHaveBeenCalledTimes(1);
    expect(store.insertSitting.mock.calls[0][0].testSwitch).toBe(false);
    expect(store.deleteSitting).not.toHaveBeenCalled();
  });
});

describe("Start pressed on an exam that is already running", () => {
  const startedAt = "2026-12-01T14:50:00.000Z";
  const running = (over: object = {}) => ({
    id: "sitting-1",
    studentId: "student",
    form: E(1),
    timeZone: "America/New_York",
    openedBy: "window",
    startedAt,
    plan: {
      rev: 0,
      breakEndsAt: null,
      modules: [
        {
          key: "rw1",
          kind: "module1",
          questionIds: ["r1-0"],
          trialIds: [],
          seconds: 1920,
          startedAt,
          endedAt: null,
        },
      ],
    },
    completedAt: null,
    result: null,
    coins: 0,
    ...over,
  });
  beforeEach(() => {
    questions.loadExamQuestions.mockResolvedValue(new Map());
    store.readResponses.mockResolvedValue([]);
  });

  it("goes back to it, on the clock it has", async () => {
    store.findSitting.mockResolvedValue(running());
    const { view } = await start();
    if (view.stage !== "module") throw new Error("not in a module");
    expect(view.sittingId).toBe("sitting-1");
    // ten of its 32 minutes are gone, and stay gone however often Start is pressed
    expect(view.module.deadline).toBe("2026-12-01T15:22:00.000Z");
    const { view: again } = await start(new Date("2026-12-01T15:20:00.000Z"));
    expect(again).toMatchObject({ module: { deadline: "2026-12-01T15:22:00.000Z" } });
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("does not end it: Start pressed while it still has time finds nothing over", async () => {
    store.findSitting.mockResolvedValue(running());
    expect((await start()).finishedNow).toBe(false);
  });

  it("refuses an exam that is finished", async () => {
    const done = running({ completedAt: NOW.toISOString() });
    store.findSitting.mockResolvedValue(done);
    store.sittingsOf.mockResolvedValue([done]);
    await expect(start()).rejects.toThrow("already started");
    expect(store.insertSitting).not.toHaveBeenCalled();
  });
});
