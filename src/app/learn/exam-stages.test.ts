// How many database trips each step of a full-length exam waits for one after another, on a made-up bank and
// a made-up student (src/test/stages.ts). A step that starts waiting for something it need not wait for fails
// here. Set STAGES_REPORT=1 to print the counts.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { SLOTS, TRIP_MS, stagesOf } from "@/test/stages";
import { PLACEMENT_FORM, formOfShown } from "@/lib/exams/placement";
import type { SittingView } from "@/lib/exams/service";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
  redirect: (to: string) => {
    throw new Error(`sent to ${to}`);
  },
}));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("@/components/site/deal/pricing-data", () => ({ everyPlanData: () => null }));
vi.mock("@/components/learn/exam/ExamFlow", () => ({ ExamFlow: () => null }));

const STUDENT = "user_exam_stages_student";
const bank = memoryBank({ perSkill: 12, generatedPerSkill: 0 });
type Row = Record<string, unknown>;
const idsOf = (subject: string) =>
  (bank.quiz_questions as Row[]).filter((q) => (q.subject === "math") === (subject === "math"));
const exam_form_items = (["reading", "math"] as const).flatMap((section) => {
  const size = section === "math" ? 22 : 27;
  const ids = idsOf(section).map((q) => q.id);
  return ["module1", "easier", "harder"].flatMap((module, m) =>
    ids.slice(m * size, (m + 1) * size).map((question_id, position) => ({
      form: PLACEMENT_FORM,
      section,
      module,
      position,
      question_id,
      trial: position < 2,
    }))
  );
});
const db = memorySupabase(
  {
    ...bank,
    exam_forms: [{ form: PLACEMENT_FORM, level: "hard", built_at: "2026-12-01T10:00:00Z" }],
    exam_form_items,
    users: [],
    subscriptions: [],
    plan_grants: [],
  },
  {
    latencyMs: TRIP_MS,
    slots: SLOTS,
    rpc: {
      // migration 20261209140000: the answers of a module still open
      save_exam_answers(a) {
        const rows = a.p_rows as Row[];
        for (const row of rows) {
          const had = (db.tables.exam_responses ??= []).find(
            (r) => r.sitting_id === a.p_sitting && r.question_id === row.question_id
          );
          const kept = { ...row, sitting_id: a.p_sitting, module: a.p_module, is_correct: null };
          if (had) Object.assign(had, kept);
          else db.tables.exam_responses.push(kept);
        }
        return { state: "saved", saved: rows.length };
      },
      // migration 20261208230000: the result, once
      complete_exam_sitting(a) {
        const row = db.tables.exam_sittings.find((s) => s.id === a.p_id)!;
        Object.assign(row, {
          result: a.p_result,
          coins: a.p_coins,
          completed_at: a.p_completed_at,
        });
        return true;
      },
    },
  }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));

import { forgetExamQuestions } from "@/lib/exams/kept-questions";
import { actionExamEndBreak, actionExamStart, actionExamSubmit } from "./exam-actions";
import ExamPage from "./exam/[form]/page";

/** The trips each step waits for now. In the comment: before the reads were made side by side. */
const STAGES: Record<string, number> = {
  "exam: the start page": 6, // 9
  "exam: Start": 7, // 17
  "exam: the page of one under way": 7, // 8
  "exam: module 1 handed in": 10, // 13
  "exam: module 2 handed in, then the break": 7, // 9
  "exam: the break ended": 6, // 7
  "exam: Math module 1 handed in": 10, // 13
  "exam: the last module handed in": 12, // 16
  // one more than any other start: only for a student who never opened the portal, which keeps the zone itself
  "exam: Start, no time zone kept yet": 9, // 17
};
const lines: string[] = [];
async function step<T>(name: string, work: () => Promise<T>): Promise<T> {
  forgetExamQuestions(); // a server that has just started, the slowest case
  const { value, stages } = await stagesOf(work);
  lines.push(`${name.padEnd(42)} ${stages} stages, ${(stages * TRIP_MS) / 1000} s`);
  if (!process.env.STAGES_REPORT) expect(stages, name).toBe(STAGES[name]);
  return value;
}
afterAll(() => {
  if (process.env.STAGES_REPORT) console.info(`\n${lines.join("\n")}\n`);
});

beforeEach(() => {
  db.tables.users = [
    { id: "u1", clerk_id: STUDENT, role: "student", time_zone: "America/Chicago" },
  ];
  db.tables.exam_sittings = [];
  db.tables.exam_responses = [];
});

const viewOf = (r: { ok: boolean; value?: SittingView; error?: string }) => {
  expect(r.error ?? null).toBeNull();
  return r.value!;
};
const start = () => actionExamStart({ form: PLACEMENT_FORM, timeZone: "America/Chicago" });
/** Submits the open module with "A" (every made-up question's key) throughout. */
function submit(view: SittingView) {
  if (view.stage !== "module") throw new Error(`not in a module: ${view.stage}`);
  return actionExamSubmit({
    sittingId: view.sittingId,
    module: view.module.key,
    answers: view.module.questions.map((q) => ({
      questionId: q.id,
      answer: "A",
      seconds: 40,
      changes: 0,
      flagged: false,
    })),
  });
}
const page = () => ExamPage({ params: Promise.resolve({ form: String(PLACEMENT_FORM) }) });

describe("the trips a full-length exam waits for", { timeout: 120_000 }, () => {
  it("from its start page to its result", async () => {
    await step("exam: the start page", page);
    let view = viewOf(await step("exam: Start", start));
    expect(view).toMatchObject({ stage: "module", module: { key: "rw1" } });
    if (view.stage === "module") expect(view.module.questions).toHaveLength(27);
    await step("exam: the page of one under way", page);
    view = viewOf(await step("exam: module 1 handed in", () => submit(view)));
    expect(view).toMatchObject({ stage: "module", module: { key: "rw2" } });
    view = viewOf(await step("exam: module 2 handed in, then the break", () => submit(view)));
    expect(view.stage).toBe("break");
    view = viewOf(
      await step("exam: the break ended", () => actionExamEndBreak({ sittingId: view.sittingId }))
    );
    view = viewOf(await step("exam: Math module 1 handed in", () => submit(view)));
    view = viewOf(await step("exam: the last module handed in", () => submit(view)));
    if (view.stage !== "done") throw new Error("not finished");
    // every answer was right
    expect(view.result.total).toBe(1600);
  });

  it("someone who is not a student is refused with nothing written", async () => {
    const view = viewOf((await stagesOf(start)).value);
    Object.assign(db.tables.users[0], { role: "parent", time_zone: null });
    const before = db.stats.writes.length;
    for (const ask of [
      start,
      () => submit(view),
      () => actionExamEndBreak({ sittingId: view.sittingId }),
    ])
      expect((await stagesOf(ask)).value).toMatchObject({
        ok: false,
        error: "Sign in with a student account to take an exam.",
      });
    expect(db.stats.writes.slice(before)).toEqual([]);
    expect(db.tables.exam_responses).toEqual([]);
  });

  it("another exam's page and its Start lead back to the one that is running", async () => {
    const other = formOfShown(1);
    db.tables.exam_forms.push({ form: other, level: "standard", built_at: "2026-12-01T10:00:00Z" });
    try {
      viewOf((await stagesOf(start)).value);
      const open = () => ExamPage({ params: Promise.resolve({ form: "1" }) });
      await expect(stagesOf(open)).rejects.toThrow(`sent to /learn/exam/${PLACEMENT_FORM}`);
      const began = () => actionExamStart({ form: other, timeZone: null });
      expect((await stagesOf(began)).value).toMatchObject({
        ok: false,
        kind: "running",
        form: PLACEMENT_FORM,
      });
      expect(db.tables.exam_sittings).toHaveLength(1);
    } finally {
      db.tables.exam_forms.pop();
    }
  });

  it("a first Start, which also keeps the student's time zone", async () => {
    db.tables.users[0].time_zone = null;
    viewOf(await step("exam: Start, no time zone kept yet", start));
    expect(db.tables.users[0].time_zone).toBe("America/Chicago");
  });
});
