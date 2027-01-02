// Attendance saved after a student joined: the class from before they joined is not marked for them, or it would
// count in their guarantee. Invented ids.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const CLASS = "11111111-1111-4111-8111-111111111111";
const HERE = "22222222-2222-4222-8222-222222222222";
const LATE = "33333333-3333-4333-8333-333333333333";
const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: async () => ({ userId: "t1" }),
  leadsClass: async () => true,
  mayTeach: vi.fn(),
  userIdOf: vi.fn(),
}));
vi.mock("@/lib/student/sat-dates", () => ({ MAX_SAT_DATES: 8, saveSatDates: vi.fn() }));
vi.mock("@/lib/student/keep-pro-open", () => ({ keepProOpen: vi.fn() }));
import { actionSaveAttendance } from "./teach-actions";

it("marks who was in the class by then, and leaves out who joined after it", async () => {
  const t = {
    sessions: [
      {
        id: CLASS,
        cohort_id: "k1",
        scheduled_start: "2026-01-05T23:00:00Z",
        status: "completed",
      },
    ],
    cohort_members: [
      { cohort_id: "k1", user_id: HERE, joined_at: "2026-01-01T00:00:00Z", left_at: null },
      { cohort_id: "k1", user_id: LATE, joined_at: "2026-01-10T00:00:00Z", left_at: null },
    ],
    class_attendance: [] as Record<string, unknown>[],
  };
  db.client = memorySupabase(t).client;
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: true });
  expect(t.class_attendance).toMatchObject([{ student_user_id: HERE, present: true }]);
  // that day again, with nobody in it then
  t.cohort_members.shift();
  t.class_attendance.length = 0;
  db.client = memorySupabase(t).client;
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toEqual({
    ok: false,
    error: "Nobody was in this class.",
  });
});
