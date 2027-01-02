// Attendance saved for a class: whoever joined after it was held is not marked, and a mark already there can be
// changed. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  /** Whether the caller leads the class now. */
  leads: true,
  who: "tutor-1",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: async () => ({ userId: m.who, role: "tutor" }),
  tutorCaller: async () => ({ userId: m.who, role: "tutor" }),
  leadsClass: async () => m.leads,
}));

import { LARGEST_CLASS } from "@/lib/scheduling/tiers";
import { actionClassDay, actionSaveAttendance } from "./teach-actions";

const CLASS = "11111111-1111-4111-8111-111111111111";
const EARLY = "22222222-2222-4222-8222-222222222222";
const LATE = "33333333-3333-4333-8333-333333333333";
const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
let tables: Record<string, Record<string, unknown>[]>;
beforeEach(() => {
  m.leads = true;
  m.who = "tutor-1";
  tables = {
    sessions: [
      {
        id: CLASS,
        cohort_id: "c",
        tutor_id: "tutor-1",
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

it("takes a day nobody came to the largest class there can be, and no longer a list than that", async () => {
  const ids = Array.from({ length: LARGEST_CLASS }, () => crypto.randomUUID());
  tables.cohort_members = ids.map((user_id) => ({
    cohort_id: "c",
    user_id,
    left_at: null,
    joined_at: at(-900),
  }));
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: ids })).toMatchObject({ ok: true });
  expect(marks().filter(([, present]) => !present)).toHaveLength(LARGEST_CLASS);
  const more = [...ids, crypto.randomUUID()];
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: more })).toMatchObject({
    ok: false,
  });
});

it("keeps what another page saved since the sheet opened, but for whoever was changed on it", async () => {
  tables.cohort_members[1].joined_at = at(-900);
  // both pages were opened before anything was saved
  await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY], changed: [EARLY] });
  await actionSaveAttendance({ sessionId: CLASS, missed: [LATE], changed: [LATE] });
  const now = new Map(tables.class_attendance.map((r) => [r.student_user_id, r.present]));
  expect(Object.fromEntries(now)).toEqual({ [EARLY]: false, [LATE]: false });
  await actionSaveAttendance({ sessionId: CLASS, missed: [LATE], changed: [EARLY] });
  expect(marks().filter(([id, present]) => id === EARLY && present)).not.toHaveLength(0);
});

it("pays the class when its attendance is saved after it, and not while it runs", async () => {
  const [day] = tables.sessions;
  Object.assign(day, {
    tutor_id: "tutor-1",
    payout_status: "not_eligible",
    duration_minutes: 60,
    scheduled_end: at(1),
  });
  tables.cohorts = [{ id: "c", name: "March", tier: "small_group" }];
  tables.users = [{ id: "tutor-1", role: "tutor", hourly_rate: 40 }];
  tables.tutor_pay_settings = [{ id: true, classes_from: at(-72) }];
  await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] });
  expect(day.payout_status).toBe("not_eligible");
  day.scheduled_end = at(-47);
  await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] });
  await actionSaveAttendance({ sessionId: CLASS, missed: [] });
  expect(day).toMatchObject({ payout_status: "pending", payout_amount: 40, tutor_hours: 1 });
});

it("keeps the attendance when the pay can't be made", async () => {
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: true });
  expect(marks()).toEqual([[EARLY, true]]);
});

it("marks who was in the class on its day, also one who has left since, and says it was held once", async () => {
  tables.cohort_members[0].left_at = at(-3);
  tables.cohort_members.push({
    cohort_id: "c",
    user_id: "gone",
    left_at: at(-60),
    joined_at: at(-900),
  });
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: true });
  expect(marks()).toEqual([[EARLY, true]]);
  const [day] = tables.sessions;
  const first = day.held_at;
  expect(day).toMatchObject({ held_by: "tutor-1", held_at: expect.any(String) });
  m.who = "other";
  await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] });
  expect(day).toMatchObject({ held_by: "tutor-1", held_at: first });
});

it("leaves a day's saved marks to the class's tutor now: whoever taught it takes them once", async () => {
  m.leads = false;
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] })).toMatchObject({
    ok: true,
  });
  const refused = { ok: false, error: expect.stringMatching(/saved already/) };
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toEqual(refused);
  expect(marks()).toEqual([[EARLY, false]]);
  // said to be held, with no marks: the same
  tables.class_attendance.length = 0;
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toEqual(refused);
  expect(marks()).toEqual([]);
  m.leads = true;
  await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] });
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: true });
});

it("takes a class with nobody in it as held only when the tutor says so", async () => {
  tables.cohort_members = [];
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: false });
  expect(tables.sessions[0].held_at).toBeUndefined();
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [], held: true })).toMatchObject({
    ok: true,
  });
  expect(tables.sessions[0].held_at).toEqual(expect.any(String));
  expect(marks()).toEqual([]);
});

it("marks nobody by that press when there were students", async () => {
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [], held: true })).toMatchObject({
    ok: false,
  });
  expect(marks()).toEqual([]);
});

it("opens that day to the tutor who taught it, when the class is another's or closed, and to nobody else", async () => {
  m.leads = false;
  tables.users = [{ id: EARLY, first_name: "Ana", last_name: "Test", email: "a@example.invalid" }];
  // missed another day of the class, which is not theirs to see now
  tables.sessions.push({ ...tables.sessions[0], id: "later", tutor_id: "tutor-2" });
  tables.class_attendance.push({ session_id: "later", student_user_id: EARLY, present: false });
  expect(await actionClassDay({ sessionId: CLASS })).toEqual({
    ok: true,
    value: {
      members: [{ id: EARLY, name: "Ana Test", first: "Ana", absent: 0 }],
      marks: {},
      held: false,
    },
  });
  expect(await actionSaveAttendance({ sessionId: CLASS, missed: [] })).toMatchObject({ ok: true });
  m.who = "tutor-3";
  for (const r of [
    await actionClassDay({ sessionId: CLASS }),
    await actionSaveAttendance({ sessionId: CLASS, missed: [EARLY] }),
  ])
    expect(r).toEqual({ ok: false, error: "This class isn't one of yours." });
  expect(marks().filter(([, here]) => here)).toHaveLength(1);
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
