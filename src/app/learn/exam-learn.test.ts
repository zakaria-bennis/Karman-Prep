// An exam whose time ran out unattended is learned from wherever it is first found over: at Start pressed on an
// old page, and at the exam's own page, as at its state and its submit. Invented ids.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  over: true,
  recalibrated: vi.fn(async () => undefined),
  paced: vi.fn(async () => undefined),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (work: () => unknown) => void work() }));
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("next/navigation", () => ({ notFound: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "student" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => "student" }));
vi.mock("@/lib/supabase/server", () => {
  const read: object = new Proxy(
    {},
    {
      get: (_, k) =>
        k === "maybeSingle"
          ? async () => ({ data: null })
          : // whose turn it is to learn (learn-later.ts): this one's, each time
            k === "then"
            ? (done: (v: unknown) => void) => done({ data: [{}], error: null })
            : () => read,
    }
  );
  return { createAdminClient: () => read };
});
vi.mock("@/lib/exams/access", () => ({
  TEST_COOKIE: "t",
  examAccess: async () => ({ testSwitch: false, planId: "pro", limit: 20 }),
  mayTest: async () => false,
  accountOf: async () => null,
}));
vi.mock("@/lib/assembler/plan-gate", () => ({ loadQuizAccess: async () => null }));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStart: async () => null }));
vi.mock("@/components/site/deal/pricing-data", () => ({ everyPlanData: () => null }));
vi.mock("@/components/learn/exam/ExamFlow", () => ({ ExamFlow: () => null }));
vi.mock("@/lib/exams/left-to-fix", () => ({ examToFix: vi.fn() }));
vi.mock("@/lib/exams/store", () => ({
  deleteSitting: vi.fn(),
  findSitting: vi.fn(),
  storeTimeZone: vi.fn(),
}));
vi.mock("@/lib/exams/calibration", () => ({
  recalibrateForm: m.recalibrated,
  learnPaceNorms: m.paced,
}));
vi.mock("@/lib/exams/service", () => {
  const found = async () => ({ view: { form: 3, stage: "done" }, finishedNow: m.over });
  return { ExamError: class extends Error {}, startExam: found, sittingState: found };
});

import { formOfShown } from "@/lib/exams/placement";
import ExamPage from "./exam/[form]/page";
import { actionExamStart } from "./exam-actions";

beforeEach(() => vi.clearAllMocks());

const start = () => actionExamStart({ form: 3, timeZone: null });
const page = () => ExamPage({ params: Promise.resolve({ form: "3" }) });

it.each([
  ["Start", start, 3],
  ["the exam's page", page, formOfShown(3)],
])("%s, finding the exam over, has it learned from", async (_, press, form) => {
  m.over = true;
  await press();
  await vi.waitFor(() => expect(m.paced).toHaveBeenCalledTimes(1));
  expect(m.recalibrated).toHaveBeenCalledWith(form);
});

it.each([
  ["Start", start],
  ["the exam's page", page],
])("%s learns nothing while the exam goes on", async (_, press) => {
  m.over = false;
  await press();
  expect(m.recalibrated).not.toHaveBeenCalled();
});

it("Start still answers with the exam alone", async () => {
  expect(await start()).toEqual({ ok: true, value: { form: 3, stage: "done" } });
});
