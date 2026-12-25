// A tutor who has left is still named on their old students' records: they lose those chats all the same.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});
import { pairOf } from "./extras";

beforeEach(() => {
  t.tables = memorySupabase({
    users: [
      { id: "tutor", role: "tutor" },
      { id: "student", role: "student" },
    ],
    cohort_members: [],
    tutor_assignments: [{ student_user_id: "student", tutor_user_id: "tutor", ended_at: null }],
  }).tables;
});

it("a student and their tutor may write to each other, whoever starts", async () => {
  expect(await pairOf("student", "tutor", null)).toMatchObject({ ok: true, tutorUuid: "tutor" });
  expect(await pairOf("tutor", "student", null)).toMatchObject({ ok: true, tutorUuid: "tutor" });
});

it("not once the tutor's role is gone", async () => {
  t.tables.users[0].role = "student";
  expect((await pairOf("tutor", "student", null)).ok).toBe(false);
  expect((await pairOf("student", "tutor", null)).ok).toBe(false);
});
