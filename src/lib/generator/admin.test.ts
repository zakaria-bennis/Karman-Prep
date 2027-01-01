// @vitest-environment node
// Pulling a generated question out tells what it was before, and Undo puts exactly that back and takes the report away.
import { beforeEach, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => ({ adminOrNull: async () => ({}) }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({}) }));
vi.mock("@/lib/student/account", () => ({ accountRow: async () => null }));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const f = fakeSupabase((op) => (db.ops.push(op), db.answer(op)));
  return { createAdminClient: () => f.client };
});
import { putBackPulled, reportGeneratedQuestion } from "./admin";

const was = { import_status: "ok", publish_status: "publish_ready" };
beforeEach(() => {
  db.ops = [];
  db.answer = (op) =>
    op.table === "generated_question_reports"
      ? { data: { id: "r1" } }
      : op.action === "update"
        ? { data: [{ id: "q1" }] }
        : { data: { id: "q1", origin: "generated", ...was } };
});

it("gives back what the question was, for Undo", async () => {
  expect(await reportGeneratedQuestion("q1", "Two right answers", "c_admin")).toEqual({
    reportId: "r1",
    was,
  });
});

it("puts back what it was and takes the report away", async () => {
  await putBackPulled("q1", { reportId: "r1", was });
  const acts = db.ops.map((o) => [o.table, o.action, o.payload]);
  expect(acts[0]).toEqual(["quiz_questions", "update", was]);
  expect(acts[1].slice(0, 2)).toEqual(["generated_question_reports", "delete"]);
});

it("leaves a question that was changed since as it is, with its report", async () => {
  db.answer = () => ({ data: [] });
  await expect(putBackPulled("q1", { reportId: "r1", was })).rejects.toThrow("changed since");
  expect(db.ops).toHaveLength(1);
});
