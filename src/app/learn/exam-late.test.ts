// An exam's answers count by when they were given, not by when they arrived: a student whose connection was
// gone as a module ran out of time lost every answer given since (wave 1, 2027-01-01). On a made-up bank and a
// made-up student, through the same actions the screen calls.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memorySupabase } from "@/test/memory-supabase";
import { PLACEMENT_FORM } from "@/lib/exams/placement";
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

const STUDENT = "user_exam_late_student";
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

import { actionExamSave, actionExamStart, actionExamState, actionExamSubmit } from "./exam-actions";

const START = Date.parse("2027-01-04T15:00:00Z");
const MIN = 60_000;
/** The placement exam's first module takes 32 minutes. */
const DEADLINE = START + 32 * MIN;

beforeEach(() => {
  db.tables.users = [
    { id: "u1", clerk_id: STUDENT, role: "student", time_zone: "America/Chicago" },
  ];
  db.tables.exam_sittings = [];
  db.tables.exam_responses = [];
  vi.useFakeTimers({ toFake: ["Date"], now: START });
});
afterEach(() => void vi.useRealTimers());

const good = (r: { ok: boolean; value?: SittingView | null; error?: string }) => {
  expect(r.error ?? null).toBeNull();
  return r.value!;
};
type Module = Extract<SittingView, { stage: "module" }>;
const inModule = (view: SittingView, key: string): Module => {
  expect(view).toMatchObject({ stage: "module", module: { key } });
  return view as Module;
};
const begin = async () =>
  inModule(
    good(await actionExamStart({ form: PLACEMENT_FORM, timeZone: "America/Chicago" })),
    "rw1"
  );
/** Every question answered "A", which is right, `at` that moment. */
const answers = (view: Module, at: number, many = 27) =>
  view.module.questions.slice(0, many).map((q) => ({
    questionId: q.id,
    answer: "A",
    seconds: 40,
    changes: 0,
    flagged: false,
    answeredAt: new Date(at).toISOString(),
  }));
const sent = (view: Module, list: object[]) => ({
  sittingId: view.sittingId,
  module: view.module.key,
  answers: list,
});
const kept = () =>
  db.tables.exam_responses.filter((r) => r.module === "rw1" && r.answer === "A" && r.is_correct)
    .length;
const module2 = () =>
  (db.tables.exam_sittings[0].plan as { modules: { kind: string }[] }).modules[1].kind;
const read = async () => good(await actionExamState({ form: PLACEMENT_FORM }));

describe("answers that arrive after the time ran out", () => {
  it("a submit that got through two minutes late keeps what was given in time", async () => {
    const view = await begin();
    vi.setSystemTime(DEADLINE + 2 * MIN);
    const next = inModule(
      good(
        await actionExamSubmit({ ...sent(view, answers(view, START + 20 * MIN)), timeUp: true })
      ),
      "rw2"
    );
    expect(kept()).toBe(27);
    // Module 2 is chosen with them, and its clock begins when the screen could show it
    expect(module2()).toBe("harder");
    expect(Date.parse(next.module.deadline)).toBe(DEADLINE + 2 * MIN + 32 * MIN);
  });

  it("the next part waits ten minutes for it at most", async () => {
    const view = await begin();
    vi.setSystemTime(DEADLINE + 25 * MIN);
    const late = { ...sent(view, answers(view, START + MIN)), timeUp: true };
    const next = inModule(good(await actionExamSubmit(late)), "rw2");
    expect(Date.parse(next.module.deadline)).toBe(DEADLINE + 42 * MIN);
  });

  it("an answer given after the time is not taken", async () => {
    const view = await begin();
    vi.setSystemTime(DEADLINE + 2 * MIN);
    const list = [...answers(view, DEADLINE - 1000, 5), ...answers(view, DEADLINE + MIN).slice(5)];
    good(await actionExamSubmit({ ...sent(view, list), timeUp: true }));
    expect(kept()).toBe(5);
  });

  it("a device that comes back later still hands in its own, and Module 2 is chosen again", async () => {
    const view = await begin();
    vi.setSystemTime(DEADLINE + 5 * MIN);
    // the exam was opened again before the answers could be sent
    inModule(await read(), "rw2");
    expect(module2()).toBe("easier");
    const late = await actionExamSave(sent(view, answers(view, START + 10 * MIN)));
    expect(late).toMatchObject({ ok: false, kind: "late" });
    expect(kept()).toBe(27);
    const next = inModule(await read(), "rw2");
    expect(module2()).toBe("harder");
    expect(next.module.questions).toHaveLength(27);
  });

  it("the later of two answers stands, whichever arrived first", async () => {
    const view = await begin();
    vi.setSystemTime(START + 20 * MIN);
    await actionExamSave(sent(view, answers(view, START + 15 * MIN)));
    vi.setSystemTime(DEADLINE + 2 * MIN);
    const old = answers(view, START + 5 * MIN).map((a) => ({ ...a, answer: "B" }));
    await actionExamSave(sent(view, old));
    await read();
    expect(kept()).toBe(27);
  });

  it("a module handed in on another device takes what was given before that, and nothing after it", async () => {
    const view = await begin();
    vi.setSystemTime(START + 20 * MIN);
    good(await actionExamSubmit({ ...sent(view, answers(view, START + MIN, 3)) }));
    expect(module2()).toBe("easier");
    vi.setSystemTime(START + 21 * MIN);
    const before = answers(view, START + 19 * MIN, 20);
    await actionExamSave(
      sent(view, [...before.slice(0, 20), ...answers(view, START + 20 * MIN + 1000).slice(20)])
    );
    expect(kept()).toBe(20);
    // the other device is in Module 2 by now: its questions stay as they are
    expect(module2()).toBe("easier");
  });
});
