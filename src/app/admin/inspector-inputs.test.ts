// The inspector's actions check their inputs with Zod before the admin check or any read (repo rule:
// server actions validate their inputs). Nothing here reaches a database.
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
  actionAcceptInspectedQuestion,
  actionBulkAcceptQuestions,
  actionBulkFlagQuestions,
  actionBulkResolveFindings,
  actionFlagInspectedQuestion,
  actionRemoveInspectedQuestionImage,
  actionReplaceInspectedQuestionImage,
  actionResolveFinding,
} from "./inspector-actions";
import { actionRestoreQuestionVersion } from "./inspector-edit-actions";

const long = "x".repeat(2001);
const many = Array.from({ length: 2001 }, (_, i) => `q${i}`);

describe("inspector actions take every shape their callers send today", () => {
  it("an empty bulk selection answers quietly, as before", async () => {
    expect(await actionBulkResolveFindings({ questionIds: [] })).toEqual({ resolved: 0 });
    expect(await actionBulkAcceptQuestions({ questionIds: [] })).toEqual({
      accepted: 0,
      resolvedFindings: 0,
    });
    expect(await actionBulkFlagQuestions({ questionIds: [] })).toEqual({
      held: [],
      say: "",
    });
  });
});

describe("inspector actions refuse bad input before the admin check", () => {
  it.each([
    ["resolve finding, no id", () => actionResolveFinding({ findingId: "" })],
    ["resolve finding, long note", () => actionResolveFinding({ findingId: "f1", note: long })],
    ["accept, no id", () => actionAcceptInspectedQuestion({ questionId: "" })],
    ["flag, long reason", () => actionFlagInspectedQuestion({ questionId: "q1", reason: long })],
    ["bulk accept, too many", () => actionBulkAcceptQuestions({ questionIds: many })],
    ["bulk flag, a blank id", () => actionBulkFlagQuestions({ questionIds: ["q1", ""] })],
    ["replace image, no id", () => actionReplaceInspectedQuestionImage("", new FormData(), null)],
    ["remove image, no id", () => actionRemoveInspectedQuestionImage("")],
    [
      "restore, no history id",
      () => actionRestoreQuestionVersion({ questionId: "q1", historyId: "" }),
    ],
    [
      "not an object",
      () => actionAcceptInspectedQuestion("q1" as unknown as { questionId: string }),
    ],
  ])("%s", async (_name, call) => {
    calls.auth = 0;
    await expect(call()).rejects.toThrow();
    expect(calls.auth).toBe(0);
  });
});
