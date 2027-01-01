import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUESTION_BANK } from "@/lib/marketing/offer";
import type { Access } from "./list-types";
import type { FormItems } from "./plan";

// The placement exam comes first and is never out of reach: it opens any day, on every plan, even
// for a student who began a numbered exam before it existed; the numbered exams wait for it.
// (P4 plan, part 3: the "order trap" it feared does not happen.) Invented ids only.
const store = vi.hoisted(() => ({
  formNumbers: vi.fn(),
  sittingsOf: vi.fn(),
  openPicks: vi.fn(),
  completePicks: vi.fn(),
  studentFacts: vi.fn(),
  loadForm: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student-memory/store", () => ({ readNotes: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("no database in tests");
  },
}));
vi.mock("./store", async (original) => ({ ...(await original<object>()), ...store }));

import { startInfo } from "./service";
import { formOfShown as E } from "./placement";

const NOW = new Date("2026-12-01T15:00:00Z");
const pro: Access = { testSwitch: false, planId: "pro", limit: QUESTION_BANK.proTests };
const free: Access = { testSwitch: false, planId: "free", limit: 0 };

const part = (prefix: string, n: number) => ({
  questionIds: Array.from({ length: n }, (_, i) => `${prefix}-${i}`),
  trialIds: [],
});
const whole = (): FormItems => ({
  reading: { module1: part("r1", 27), easier: part("re", 27), harder: part("rh", 27) },
  math: { module1: part("m1", 22), easier: part("me", 22), harder: part("mh", 22) },
});
const sat = (form: number) => ({
  id: `sitting-${form}`,
  studentId: "student",
  form,
  timeZone: "America/New_York",
  openedBy: "window",
  startedAt: "2026-11-01T15:00:00Z",
  plan: { modules: [] },
  completedAt: "2026-11-01T17:30:00Z",
  result: null,
  coins: 0,
});

beforeEach(() => {
  vi.clearAllMocks();
  store.openPicks.mockResolvedValue([]);
  store.formNumbers.mockResolvedValue([E(1), E(2), E(3), 99]);
  store.sittingsOf.mockResolvedValue([]);
  store.studentFacts.mockResolvedValue({
    userId: "user-1",
    timeZone: "America/New_York",
    accommodation: 1,
  });
  store.loadForm.mockImplementation(async (form: number) => ({
    form,
    level: form === 99 ? "hard" : "standard",
    items: whole(),
  }));
});

describe("the placement exam comes first", () => {
  it("opens for a new student on any day", async () => {
    await expect(startInfo("student", E(99), pro, NOW)).resolves.toMatchObject({ form: E(99) });
  });

  it("still opens after a numbered exam taken before it existed", async () => {
    store.sittingsOf.mockResolvedValue([sat(E(1))]);
    await expect(startInfo("student", E(99), pro, NOW)).resolves.toMatchObject({ form: E(99) });
  });

  it("opens on the Free plan, which has no numbered exams", async () => {
    await expect(startInfo("student", E(99), free, NOW)).resolves.toMatchObject({ form: E(99) });
  });

  it("comes before the first numbered exam", async () => {
    await expect(startInfo("student", E(1), pro, NOW)).rejects.toMatchObject({
      kind: "order",
      message: expect.stringContaining("Placement exam"),
    });
  });

  it("comes before the next numbered exam for a student who began without it", async () => {
    store.sittingsOf.mockResolvedValue([sat(E(1))]);
    await expect(startInfo("student", E(2), pro, NOW)).rejects.toMatchObject({ kind: "order" });
  });

  it("once taken, the numbered exams follow in order", async () => {
    store.sittingsOf.mockResolvedValue([sat(E(99))]);
    await expect(startInfo("student", E(1), pro, NOW)).resolves.toMatchObject({ form: E(1) });
  });

  it("puts the tutor's choice ahead of the usual order, and nothing else", async () => {
    store.sittingsOf.mockResolvedValue([sat(E(99))]);
    store.openPicks.mockResolvedValue([{ exam_form: E(3), created_at: "2026-11-20T00:00:00Z" }]);
    await expect(startInfo("student", E(3), pro, NOW)).resolves.toMatchObject({ form: E(3) });
    await expect(startInfo("student", E(1), pro, NOW)).rejects.toMatchObject({
      kind: "order",
      message: "Exams go in order. Your next one is Exam 3.",
    });
  });

  it("goes back to the usual order once the chosen exam is started", async () => {
    store.sittingsOf.mockResolvedValue([sat(E(99)), sat(E(3))]);
    store.openPicks.mockResolvedValue([{ exam_form: E(3), created_at: "2026-11-20T00:00:00Z" }]);
    await expect(startInfo("student", E(1), pro, NOW)).resolves.toMatchObject({ form: E(1) });
  });
});
