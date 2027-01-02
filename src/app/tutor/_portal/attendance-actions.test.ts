// Attendance saved for a class: whoever joined after it was held is not marked, and a mark already there can be
// changed. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: async () => ({ userId: "tutor-1" }),
  leadsClass: async () => true,
}));

import { actionSaveAttendance } from "./teach-actions";

const CLASS = "11111111-1111-4111-8111-111111111111";
const EARLY = "22222222-2222-4222-8222-222222222222";
const LATE = "33333333-3333-4333-8333-333333333333";
const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  tables = {
    sessions: [
      {
        id: CLASS,
        cohort_id: "c",
        scheduled_start: at(-48),
        scheduled_end: at(-47),
        status: "completed",
      },
    ],
    cohort_members: [
      { cohort_id: "c", user_id: EARLY, left_at: null, joined_at: at(-900) },
      { cohort_id: "c", user_id: LATE, left_at: null, joined_at: at(-24) },
    ],
    class_attendance: [],
  };
  m.db = memorySupabase(tables);
});
const marks = () => tables.class_attendance.map((r) => [r.student_user_id, r.present]);

it("leaves out a student who joined after the class", async () => {
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] })).toMatchObject({
    ok: true,
  });
  expect(marks()).toEqual([[EARLY, false]]);
});

it("still changes a mark they were given", async () => {
  tables.class_attendance.push({ session_id: CLASS, student_user_id: LATE, present: false });
  await actionSaveAttendance({ sessionId: CLASS, missed: [] });
  expect(marks()).toContainEqual([EARLY, true]);
  expect(marks().filter(([id, present]) => id === LATE && present)).toHaveLength(1);
});

it("keeps the day of a mark from before the seat they have now, which shows they sat there then", async () => {
  const then = at(-47);
  tables.class_attendance.push(
    { session_id: CLASS, student_user_id: LATE, present: true, marked_at: then },
    { session_id: CLASS, student_user_id: EARLY, present: true, marked_at: then }
  );
  await actionSaveAttendance({ sessionId: CLASS, missed: [LATE] });
  const last = (id: string) =>
    tables.class_attendance.filter((r) => r.student_user_id === id).at(-1);
  expect(last(LATE)).toMatchObject({ present: false, marked_at: then });
  expect(last(EARLY)?.marked_at).not.toBe(then);
});
