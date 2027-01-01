import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import type { Access } from "./list-types";
import type { SittingRecord } from "./store";

// The exam service reads the database through ./store; these tests feed it directly.
const store = vi.hoisted(() => ({
  formNumbers: vi.fn(),
  sittingsOf: vi.fn(),
  openPicks: vi.fn(),
  completePicks: vi.fn(),
  studentFacts: vi.fn(),
  loadForm: vi.fn(),
  formBuiltAt: vi.fn(),
  insertSitting: vi.fn(),
  findSitting: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));

import { ExamError, examList, startExam, startInfo } from "./service";
import { PLAN_ENTITLEMENTS } from "@/lib/plans/catalog";
import { formOfShown as E } from "./placement";

const NOW = new Date("2026-11-28T15:00:00Z");
// taken well before the last 7 days, so the week's count is not what these tests are about
const EARLIER = "2026-10-20T15:00:00Z";
const FORMS = [99, ...Array.from({ length: 20 }, (_, i) => i + 1)];
/** A plan that opens five exams: no plan does today, but the limit is still enforced. */
const five: Access = { testSwitch: true, planId: "pro", limit: 5 };
/** A student of a school or a tutor (Pro without the extras; founder, 2026-12-22). */
const given: Access = {
  testSwitch: true,
  planId: "practice",
  limit: PLAN_ENTITLEMENTS.practice.fullLengthTestLimit,
};
const pro: Access = { testSwitch: true, planId: "pro", limit: QUESTION_BANK.proTests };

const sitting = (form: number, done = true): SittingRecord => ({
  id: `s${form}`,
  studentId: "student",
  form,
  timeZone: "America/New_York",
  openedBy: "window",
  startedAt: EARLIER,
  plan: { modules: [] } as unknown as SittingRecord["plan"],
  completedAt: done ? EARLIER : null,
  result: null,
  coins: 0,
});
/** The placement exam and exams 1 to n, all finished. */
const finished = (n: number) =>
  [99, ...Array.from({ length: n }, (_, i) => i + 1)].map((f) => sitting(E(f)));

beforeEach(() => {
  vi.clearAllMocks();
  store.openPicks.mockResolvedValue([]);
  store.findSitting.mockResolvedValue(null);
  store.formBuiltAt.mockResolvedValue("2026-11-01T10:00:00Z");
  store.formNumbers.mockResolvedValue(FORMS);
  store.studentFacts.mockResolvedValue({
    userId: "user-1",
    timeZone: "America/New_York",
    accommodation: 1,
  });
  store.loadForm.mockResolvedValue({ form: E(6), level: "standard", items: [] });
});

describe("the exam limit, where a sitting starts", () => {
  it("refuses a sixth exam on a plan of five, even asked for directly", async () => {
    store.sittingsOf.mockResolvedValue(finished(5));
    const asked = startExam({
      studentId: "student",
      form: E(6),
      access: five,
      timeZone: null,
      now: NOW,
    });
    await expect(asked).rejects.toBeInstanceOf(ExamError);
    await expect(
      startExam({ studentId: "student", form: E(6), access: five, timeZone: null, now: NOW })
    ).rejects.toMatchObject({
      kind: "limit",
    });
    await expect(startInfo("student", E(6), five, NOW)).rejects.toMatchObject({
      kind: "limit",
    });
    expect(store.insertSitting).not.toHaveBeenCalled();
  });

  it("refuses a later exam out of order on any plan", async () => {
    store.sittingsOf.mockResolvedValue(finished(5));
    await expect(startInfo("student", E(12), pro, NOW)).rejects.toMatchObject({ kind: "order" });
  });

  it("lets Pro, and a student of a school or a tutor, start exam 6", async () => {
    store.sittingsOf.mockResolvedValue(finished(5));
    await expect(startInfo("student", E(6), pro, NOW)).resolves.toMatchObject({ form: E(6) });
    await expect(startInfo("student", E(6), given, NOW)).resolves.toMatchObject({ form: E(6) });
  });

  it("lets a student on a plan of five start exam 5 and the placement exam", async () => {
    store.sittingsOf.mockResolvedValue(finished(4));
    await expect(startInfo("student", E(5), five, NOW)).resolves.toMatchObject({ form: E(5) });
    store.sittingsOf.mockResolvedValue([]);
    await expect(startInfo("student", E(99), five, NOW)).resolves.toMatchObject({
      form: E(99),
    });
  });

  it("refuses Free every numbered exam, with the placement exam left open", async () => {
    const free: Access = { testSwitch: true, planId: "free", limit: 0 };
    store.sittingsOf.mockResolvedValue([]);
    await expect(startInfo("student", E(99), free, NOW)).resolves.toMatchObject({ form: E(99) });
    store.sittingsOf.mockResolvedValue(finished(0));
    await expect(startInfo("student", E(1), free, NOW)).rejects.toMatchObject({ kind: "limit" });
  });
});

describe("the exam list", () => {
  it("locks exams 6 to 20 on a plan of five with the upgrade status, and none on a given Pro", async () => {
    store.sittingsOf.mockResolvedValue(finished(5));
    const list = await examList("student", five, NOW);
    const status = new Map(list.exams.map((e) => [e.form, e.status]));
    expect(status.get(E(5))).toBe("done");
    for (let form = 6; form <= 20; form++) expect(status.get(E(form))).toBe("upgrade");
    const open = await examList("student", given, NOW);
    expect(open.exams.some((e) => e.status === "upgrade")).toBe(false);
  });

  it("gives each exam its level, and a scored exam its two section scores", async () => {
    const scored = {
      ...sitting(E(1)),
      result: {
        total: 1210,
        reading: { score: 600, right: 40, scored: 50 },
        math: { score: 610, right: 32, scored: 40 },
      } as unknown as SittingRecord["result"],
    };
    store.sittingsOf.mockResolvedValue([sitting(E(99)), scored]);
    const list = await examList("student", pro, NOW);
    const exam = new Map(list.exams.map((e) => [e.form, e]));
    expect(exam.get(E(1))).toMatchObject({ total: 1210, reading: 600, math: 610, level: "easy" });
    expect(exam.get(E(2))).toMatchObject({ total: null, reading: null, math: null, level: "easy" });
    // the placement exam shows no level
    expect(exam.get(E(99))?.level).toBeNull();
  });

  it("keeps an exam started on an earlier plan open to finish and review", async () => {
    // started exam 7 while on Pro, now on a plan of five
    store.sittingsOf.mockResolvedValue([...finished(6), sitting(E(7), false)]);
    const list = await examList("student", five, NOW);
    const status = new Map(list.exams.map((e) => [e.form, e.status]));
    expect(status.get(E(6))).toBe("done");
    expect(status.get(E(7))).toBe("in-progress");
    expect(status.get(E(8))).toBe("upgrade");
  });
});
