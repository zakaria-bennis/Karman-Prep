// The older question actions: what cannot be undone, or changes many at once, is written in the log.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown, deleted: true }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c_admin" }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/supabase/queries/admin", async (real) => ({
  ...(await real<object>()),
  requireRole: async () => true,
}));
vi.mock("@/lib/supabase/queries/quiz", async (real) => ({
  ...(await real<object>()),
  deleteQuestion: vi.fn(),
  deleteQuestions: async (ids: string[]) => (m.deleted ? ids.length : 0),
}));
import { actionBulkRejectQuestions, actionDeleteQuestion } from "../../actions";

const Q = "55555555-5555-4555-8555-555555555555";
const ADMIN = "11111111-1111-4111-8111-111111111111";
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  m.deleted = true;
  tables = { users: [{ id: ADMIN, clerk_id: "c_admin" }], admin_activity: [] };
  m.client = memorySupabase(tables).client;
});

it("a question deleted", async () => {
  await actionDeleteQuestion(Q, Q);
  expect(tables.admin_activity).toMatchObject([
    {
      admin_id: ADMIN,
      action: "question deleted",
      subject: `question:${Q}`,
      words: "Deleted a question for good",
    },
  ]);
});

it("many at once in one line, and none when nothing went", async () => {
  await actionBulkRejectQuestions([Q, ADMIN]);
  expect(tables.admin_activity.map((l) => l.words)).toEqual(["Deleted 2 questions for good"]);
  m.deleted = false;
  await actionBulkRejectQuestions([Q]);
  expect(tables.admin_activity).toHaveLength(1);
});
