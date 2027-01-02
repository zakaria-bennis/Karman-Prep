// The older question actions check their inputs with Zod before anything else (review finding P6).
import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ auth: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => {
    calls.auth += 1;
    return { userId: "admin_clerk" };
  },
}));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => true }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import {
  actionApproveQuestion,
  actionBulkApproveQuestions,
  actionFlagQuestion,
  actionGetFieldHistory,
  actionHardDeleteRejectedQuestion,
  actionRestoreRejectedQuestion,
} from "./actions";

const ID = "55555555-5555-4555-8555-555555555555";

describe("older question actions refuse bad input before the admin check", () => {
  it.each([
    ["approve", () => actionApproveQuestion("1; drop table")],
    ["restore", () => actionRestoreRejectedQuestion("nope")],
    ["hard delete", () => actionHardDeleteRejectedQuestion("")],
    ["flag", () => actionFlagQuestion(ID, "x".repeat(2001))],
    ["bulk approve", () => actionBulkApproveQuestions([ID, "bad"])],
    ["field history", () => actionGetFieldHistory(ID, "")],
  ])("%s", async (_name, call) => {
    calls.auth = 0;
    await expect(call()).rejects.toThrow();
    expect(calls.auth).toBe(0);
  });
});
