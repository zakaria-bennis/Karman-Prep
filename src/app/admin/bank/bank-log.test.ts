// What the question pages write in the founder's log: one line for what was done, none when nothing was, and a log
// that fails never makes the act look failed. Made-up ids; the database is a recording fake.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));
const soft = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({
    clerkId: "admin_clerk",
    userId: "11111111-1111-4111-8111-111111111111",
  }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const f = fakeSupabase((op) => (db.ops.push(op), db.answer(op)));
  return { createAdminClient: () => f.client };
});
vi.mock("@/lib/admin/portal/as-student", () => ({ loadAsStudent: vi.fn() }));
vi.mock("@/lib/generator/admin", () => ({
  generatedAmong: async () => [],
  reportGeneratedQuestion: async () => undefined,
}));
vi.mock("@/lib/generator/switch", () => ({
  gradedReadyCount: async () => 7,
  gradedUnsorted: async () => false,
  setGradedShown: async () => undefined,
}));
vi.mock("@/lib/supabase/queries/quiz/rejected", () => ({ softRejectQuestion: soft }));

import { dealWithReport, resolveStudentReport } from "./reports/actions";
import { resolveFlag } from "./actions";
import { reportGenerated, setGradedRelease } from "../generated/actions";
import { acceptImported, rejectImported } from "../questions/review/actions";

const R = "22222222-2222-4222-8222-222222222222";
const Q = "33333333-3333-4333-8333-333333333333";
const Q2 = "44444444-4444-4444-8444-444444444444";

const lines = () =>
  db.ops
    .filter((o) => o.table === "admin_activity")
    .map((o) => {
      const p = o.payload as Record<string, unknown>;
      return [p.action, p.subject, p.words];
    });
let changed = true;
let logFails = false;
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.ops = [];
  changed = true;
  logFails = false;
  soft.mockReset().mockResolvedValue({ rejected: true });
  db.answer = (op) => {
    if (op.table === "admin_activity") return logFails ? { error: { message: "down" } } : {};
    if (op.table === "users") return { data: { id: "11111111-1111-4111-8111-111111111111" } };
    if (/^(flagged_questions|question_import_flags)$/.test(op.table) && op.action === "update")
      return { data: changed ? [{ id: R, question_id: Q }] : [] };
    return { data: [] };
  };
});

const ACTS: [string, () => Promise<{ ok: boolean }>, unknown[]][] = [
  [
    "a report dealt with",
    () => dealWithReport({ reportId: R }),
    ["report dealt with", `question:${Q}`, "Dealt with a reported question"],
  ],
  [
    "a flag closed",
    () => resolveFlag({ flagId: R, questionId: Q }),
    ["flag closed", `question:${Q}`, "Closed a flag on a question"],
  ],
  [
    "the graded switch",
    () => setGradedRelease({ on: true }),
    ["graded questions", "switch:graded", "Turned graded questions on for students"],
  ],
  [
    "an imported question rejected",
    () => rejectImported({ ids: [Q] }),
    ["question deleted", `question:${Q}`, "Rejected 1 imported question"],
  ],
  [
    "two rejected at once",
    () => rejectImported({ ids: [Q, Q2] }),
    ["question deleted", "question:many", "Rejected 2 imported questions"],
  ],
  [
    "an imported question accepted",
    () => acceptImported({ id: Q, nodeId: null }),
    ["questions accepted", `question:${Q}`, "Accepted an imported question"],
  ],
];

describe("what is written down", () => {
  it.each(ACTS)("%s writes one line", async (_, act, line) => {
    expect((await act()).ok).toBe(true);
    expect(lines()).toEqual([line]);
  });

  it.each(ACTS)("%s still went through when the log fails", async (_, act) => {
    logFails = true;
    expect((await act()).ok).toBe(true);
  });

  it("a generated question pulled out is written with its reason", async () => {
    await reportGenerated({ questionId: Q, reason: "Two right answers" });
    expect(lines()).toEqual([
      ["question pulled", `question:${Q}`, "Pulled out a generated question: Two right answers"],
    ]);
  });

  it("writes nothing when the report was dealt with already, or when Today writes its own line", async () => {
    changed = false;
    expect((await dealWithReport({ reportId: R })).ok).toBe(true);
    changed = true;
    expect((await resolveStudentReport({ reportId: R })).ok).toBe(true);
    expect(lines()).toEqual([]);
  });
});

describe("rejecting imported questions", () => {
  it("keeps each one in Rejected, and says which did not go", async () => {
    soft.mockImplementation(async (id: string) => {
      if (id === Q2) throw new Error("down");
      return { rejected: true };
    });
    expect(await rejectImported({ ids: [Q, Q2] })).toMatchObject({ ok: true, done: [Q] });
    expect(soft).toHaveBeenCalledWith(Q, { rejectedByUserId: "admin_clerk" });
    expect(lines()[0][2]).toBe("Rejected 1 imported question");
  });
});
