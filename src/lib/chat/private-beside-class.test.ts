// A student in one tutor's class can have Private sessions with another tutor: both are theirs to write to.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("./refunded", () => ({ classTutorChatClosed: async () => false }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
import { pairOf } from "./extras";

beforeEach(() => {
  t.tables = {
    users: [
      { id: "class-tutor", role: "tutor" },
      { id: "private-tutor", role: "tutor" },
      { id: "another-tutor", role: "tutor" },
      { id: "student", role: "student" },
    ],
    cohorts: [{ id: "class", tutor_user_id: "class-tutor" }],
    cohort_members: [
      {
        user_id: "student",
        cohort_id: "class",
        left_at: null,
        joined_at: "2026-12-01T00:00:00Z",
        cohorts: { tutor_user_id: "class-tutor" },
      },
    ],
    tutor_assignments: [
      { student_user_id: "student", tutor_user_id: "private-tutor", ended_at: null },
    ],
  };
});

it("the Private tutor and the student may write to each other, whoever starts, and so may the class's", async () => {
  for (const tutorUuid of ["private-tutor", "class-tutor"]) {
    expect(await pairOf(tutorUuid, "student", null)).toMatchObject({ ok: true, tutorUuid });
    expect(await pairOf("student", tutorUuid, null)).toMatchObject({ ok: true, tutorUuid });
  }
});

it("not a tutor of neither, nor one whose Private sessions have ended", async () => {
  expect((await pairOf("another-tutor", "student", null)).ok).toBe(false);
  expect((await pairOf("private-tutor", "class-tutor", null)).ok).toBe(false);
  t.tables.tutor_assignments[0].ended_at = "2026-12-20T00:00:00Z";
  expect((await pairOf("private-tutor", "student", null)).ok).toBe(false);
  expect((await pairOf("student", "private-tutor", null)).ok).toBe(false);
});
