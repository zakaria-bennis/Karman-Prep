import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import type { Access } from "./list-types";
import type { FormItems } from "./plan";
import type { SittingRecord } from "./store";

// The limits on starting, where a sitting starts (founder, 2026-12-19): any day, three in any 7 days,
// and for Cohort and Private never on the day of a class or session. Invented ids only.
const store = vi.hoisted(() => ({
  formNumbers: vi.fn(),
  sittingsOf: vi.fn(),
  openPicks: vi.fn(),
  completePicks: vi.fn(),
  studentFacts: vi.fn(),
  sessionStarts: vi.fn(),
  loadForm: vi.fn(),
  formBuiltAt: vi.fn(),
  insertSitting: vi.fn(),
  deleteSitting: vi.fn(),
  findSitting: vi.fn(),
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

import { examList, startExam, startInfo } from "./service";
import { formOfShown as E } from "./placement";
import { newPlan } from "./plan";

const NOW = new Date("2026-12-16T20:00:00Z"); // Wednesday, 2 pm Central
const ago = (days: number, hours = 0) =>
  new Date(NOW.getTime() - (days * 24 + hours) * 3_600_000).toISOString();
const FORMS = [99, ...Array.from({ length: 20 }, (_, i) => i + 1)];
const plan = (planId: Access["planId"], testSwitch = false): Access => ({
  testSwitch,
  planId,
  limit:
    planId === "free"
      ? 0
      : planId === "practice" || planId === "pro"
        ? QUESTION_BANK.proTests
        : null,
});

const part = (prefix: string, n: number) => ({
  questionIds: Array.from({ length: n }, (_, i) => `${prefix}-${i}`),
  trialIds: [],
});
const whole = (): FormItems => ({
  reading: { module1: part("r1", 27), easier: part("re", 27), harder: part("rh", 27) },
  math: { module1: part("m1", 22), easier: part("me", 22), harder: part("mh", 22) },
});
const sitting = (form: number, startedAt: string): SittingRecord => ({
  id: `s${form}`,
  studentId: "student",
  form,
  timeZone: "America/Chicago",
  openedBy: "window",
  startedAt,
  plan: { modules: [] } as unknown as SittingRecord["plan"],
  completedAt: startedAt,
  result: null,
  coins: 0,
});
/** The placement exam long ago, then exams 1, 2, ... started at these times. */
const taken = (...starts: string[]) => [
  sitting(E(99), "2026-10-01T15:00:00Z"),
  ...starts.map((at, i) => sitting(E(i + 1), at)),
];
const start = (form: number, access: Access, now = NOW) =>
  startExam({ studentId: "student", form, access, timeZone: null, now });

beforeEach(() => {
  vi.clearAllMocks();
  store.openPicks.mockResolvedValue([]);
  store.formNumbers.mockResolvedValue(FORMS);
  store.sittingsOf.mockResolvedValue(taken());
  store.studentFacts.mockResolvedValue({
    userId: "user-1",
    timeZone: "America/Chicago",
    accommodation: 1,
  });
  store.sessionStarts.mockResolvedValue([]);
  store.loadForm.mockImplementation(async (form: number) => ({
    form,
    level: "standard",
    items: whole(),
  }));
  store.formBuiltAt.mockResolvedValue("2026-12-06T10:00:00Z");
  store.insertSitting.mockImplementation(async (made) => ({
    id: "sitting-new",
    studentId: made.studentId,
    form: made.form,
    plan: made.plan,
    completedAt: null,
    result: null,
  }));
  store.findSitting.mockResolvedValue(null);
  questions.unservableIds.mockResolvedValue([]);
});

describe("any day of the week", () => {
  it("starts an exam on every day, Monday to Sunday", async () => {
    for (let day = 0; day < 7; day++) {
      const now = new Date(NOW.getTime() + day * 24 * 3_600_000);
      await expect(startInfo("student", E(1), plan("pro"), now)).resolves.toMatchObject({
        form: E(1),
        opensWith: "open",
      });
    }
  });

  it("starts at any hour, 3 am included", async () => {
    const night = new Date("2026-12-16T09:00:00Z"); // 3 am Central
    await expect(startInfo("student", E(1), plan("practice"), night)).resolves.toMatchObject({
      form: E(1),
    });
  });
});

describe("three in any 7 days", () => {
  it("starts the first, second and third, and counts them on the start page", async () => {
    await expect(startInfo("student", E(1), plan("pro"), NOW)).resolves.toMatchObject({
      week: { limit: 3, used: 0, left: 3 },
    });
    store.sittingsOf.mockResolvedValue(taken(ago(2), ago(1)));
    await expect(startInfo("student", E(3), plan("pro"), NOW)).resolves.toMatchObject({
      week: { limit: 3, used: 2, left: 1 },
    });
  });

  it("refuses the fourth, even asked for directly, and says when the next opens", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(6, 22), ago(2), ago(1)));
    for (const planId of ["practice", "pro"] as const) {
      await expect(start(E(4), plan(planId))).rejects.toMatchObject({
        kind: "week",
        // the oldest was started last Wednesday at 4 pm Central: the next opens today at 4 pm
        message:
          "You have started 3 full-length exams in the last 7 days. Your next one opens Wednesday, 4:00 pm.",
      });
      await expect(startInfo("student", E(4), plan(planId), NOW)).rejects.toMatchObject({
        kind: "week",
      });
    }
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("starts the fourth once the oldest is 7 days old", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(6, 22), ago(2), ago(1)));
    const later = new Date(NOW.getTime() + 2 * 3_600_000);
    await start(E(4), plan("pro"), later).catch(() => undefined);
    expect(store.insertSitting).toHaveBeenCalledTimes(1);
  });

  it("counts the placement exam as one of the three", async () => {
    store.sittingsOf.mockResolvedValue([
      sitting(E(99), ago(3)),
      sitting(E(1), ago(2)),
      sitting(E(2), ago(1)),
    ]);
    await expect(start(E(3), plan("pro"))).rejects.toMatchObject({ kind: "week" });
  });

  it("counts an exam still running", async () => {
    store.sittingsOf.mockResolvedValue([
      ...taken(ago(3), ago(2)),
      { ...sitting(E(3), ago(0, 1)), completedAt: null },
    ]);
    await expect(start(E(4), plan("pro"))).rejects.toMatchObject({ kind: "week" });
  });

  it("never holds the placement exam", async () => {
    // three numbered exams this week from before the placement exam existed
    store.sittingsOf.mockResolvedValue([
      sitting(E(1), ago(3)),
      sitting(E(2), ago(2)),
      sitting(E(3), ago(1)),
    ]);
    await expect(startInfo("student", E(99), plan("free"), NOW)).resolves.toMatchObject({
      form: E(99),
    });
  });

  it("lets the test switch past the count, and marks the sitting", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(3), ago(2), ago(1)));
    await start(E(4), plan("pro", true)).catch(() => undefined);
    expect(store.insertSitting.mock.calls[0][0].testSwitch).toBe(true);
  });

  it("holds the same for Cohort and Private", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(3), ago(2), ago(1)));
    for (const planId of ["cohort", "private-10", "private-20"] as const)
      await expect(start(E(4), plan(planId))).rejects.toMatchObject({ kind: "week" });
  });
});

describe("the exam list says what is left and when the next opens", () => {
  it("counts down the three", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(1)));
    const list = await examList("student", plan("pro"), NOW);
    expect(list.week).toEqual({ limit: 3, used: 1, left: 2 });
    expect(list.hold).toBeNull();
    expect(list.opensWith).toBe("open");
  });

  it("with none left, gives the moment the next opens", async () => {
    store.sittingsOf.mockResolvedValue(taken(ago(6, 22), ago(2), ago(1)));
    const list = await examList("student", plan("pro"), NOW);
    expect(list.week.left).toBe(0);
    expect(list.opensWith).toBeNull();
    expect(list.hold).toMatchObject({
      why: "week",
      opensAt: new Date(NOW.getTime() + 2 * 3_600_000).toISOString(),
    });
    expect(list.zone).toBe("America/Chicago");
  });
});

describe("Cohort and Private: not on the day of a class or session", () => {
  const classTonight = [{ at: "2026-12-17T01:00:00Z", kind: "class" as const }]; // Wed 7 pm Central

  it("refuses an exam on a class day and says when exams open again", async () => {
    store.sessionStarts.mockResolvedValue(classTonight);
    await expect(start(E(1), plan("cohort"))).rejects.toMatchObject({
      kind: "session",
      message: "You have a class today. Full-length exams open again tomorrow.",
    });
    expect(store.insertSitting).not.toHaveBeenCalled();
    const list = await examList("student", plan("cohort"), NOW);
    expect(list.hold).toMatchObject({ why: "session", kind: "class", opensOn: "2026-12-17" });
  });

  it("refuses a Private student on the day of a tutoring session", async () => {
    store.sessionStarts.mockResolvedValue([{ at: "2026-12-16T15:00:00Z", kind: "session" }]);
    await expect(start(E(1), plan("private-10"))).rejects.toMatchObject({
      kind: "session",
      message: "You have a session today. Full-length exams open again tomorrow.",
    });
  });

  it("starts on a day with no class", async () => {
    store.sessionStarts.mockResolvedValue([{ at: "2026-12-18T01:00:00Z", kind: "class" }]);
    await start(E(1), plan("cohort")).catch(() => undefined);
    expect(store.insertSitting).toHaveBeenCalledTimes(1);
  });

  it("never asks about classes for a self-study plan", async () => {
    store.sessionStarts.mockResolvedValue(classTonight);
    for (const planId of ["practice", "pro"] as const)
      await expect(startInfo("student", E(1), plan(planId), NOW)).resolves.toMatchObject({
        form: E(1),
      });
    expect(store.sessionStarts).not.toHaveBeenCalled();
  });

  it("does not hold the placement exam on a class day", async () => {
    store.sittingsOf.mockResolvedValue([]);
    store.sessionStarts.mockResolvedValue(classTonight);
    await expect(startInfo("student", E(99), plan("cohort"), NOW)).resolves.toMatchObject({
      form: E(99),
    });
  });

  it("refuses the start when the classes cannot be read, rather than guess", async () => {
    store.sessionStarts.mockRejectedValue(new Error("Sessions could not be loaded"));
    await expect(start(E(1), plan("cohort"))).rejects.toThrow("Sessions could not be loaded");
    expect(store.insertSitting).not.toHaveBeenCalled();
  });
});

describe("an exam left before its end", () => {
  const left = (startedAt: string): SittingRecord => ({
    ...sitting(E(1), startedAt),
    completedAt: null,
    plan: newPlan({
      form: E(1),
      level: "standard",
      items: whole(),
      accommodation: 1,
      startedAt: new Date(startedAt),
    }),
  });

  it("is running while its clock is", async () => {
    store.sittingsOf.mockResolvedValue([...taken(), left(ago(0, 0.2))]);
    expect((await examList("student", plan("pro"), NOW)).running).toBe(E(1));
  });

  it("is never said to be running once its time is over, even if it could not be ended", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    store.sittingsOf.mockResolvedValue([...taken(), left(ago(0, 5))]);
    const list = await examList("student", plan("pro"), NOW);
    expect(list.running).toBeNull();
    expect(list.next).toBe(E(2));
  });
});
