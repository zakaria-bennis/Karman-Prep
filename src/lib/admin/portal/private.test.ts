// The hours on Admin's Private page are the hours on the student's own Schedule. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});

import { loadStudentBookings } from "@/lib/bookings/state";
import { adb } from "./db";
import { loadPrivate, waitingForTutor } from "./private";
import { loadNextUp } from "./today";

const NOW = Date.parse("2026-12-31T18:00:00Z");
const DAY = 86_400_000;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [MAYA, TIA] = [id(1), id(2)];
const at = (days: number) => new Date(NOW + days * DAY).toISOString();
let n = 100;
const session = (days: number, over: Record<string, unknown> = {}) => ({
  id: id(++n),
  student_id: MAYA,
  tutor_id: TIA,
  cohort_id: null,
  plan_tier: "private",
  scheduled_start: at(days),
  scheduled_end: new Date(NOW + days * DAY + 3_600_000).toISOString(),
  duration_minutes: 60,
  status: "scheduled",
  credit_forfeited: false,
  reschedule_count: 0,
  created_at: at(-30),
  ...over,
});
const grant = (over: Record<string, unknown> = {}) => ({
  id: id(++n),
  user_id: "c_maya",
  plan_id: "private-10",
  created_at: at(-20),
  starts_at: at(-20),
  expires_at: null,
  revoked_at: null,
  ...over,
});
const student = () =>
  loadStudentBookings(adb(), { studentUuid: MAYA, clerkId: "c_maya", pack: "private-10" }, NOW, {
    strict: true,
  });

beforeEach(() => {
  t.tables = {
    users: [
      { id: MAYA, clerk_id: "c_maya", role: "student", first_name: "Maya", last_name: "Test" },
      { id: TIA, clerk_id: "c_tia", role: "tutor", first_name: "Tia", last_name: "Test" },
    ],
    plan_grants: [grant()],
    tutor_assignments: [{ id: id(3), tutor_user_id: TIA, student_user_id: MAYA, ended_at: null }],
    private_hour_purchases: [],
    bookings: [],
    booking_changes: [],
    session_attendance: [],
  };
});

it("counts the sessions as the student's Schedule does", async () => {
  const unheld = session(-3);
  t.tables.session_attendance = [{ booking_id: unheld.id, outcome: "tutor_absent" }];
  t.tables.bookings = [
    session(-6, { status: "completed" }),
    // over, and still "scheduled": it was held
    session(-5),
    session(-4, { status: "cancelled", credit_forfeited: true }),
    session(-4.5, { status: "cancelled" }),
    // the tutor never came: the hour stays the family's
    unheld,
    // from a package before this one
    session(-60, { status: "completed" }),
    session(2),
    session(3, { status: "cancelled" }),
  ];
  t.tables.private_hour_purchases = [
    { id: id(4), user_id: MAYA, hours: 4, amount_cents: 40000, refunded_cents: 20000 },
  ];
  const mine = await student();
  const { students, sold } = await loadPrivate(NOW);
  expect(students).toHaveLength(1);
  expect(students[0]).toMatchObject({ bought: 12, used: 3, booked: 1, left: 8, next: at(2) });
  expect(mine.hours).toEqual({ total: 12, used: 3, booked: 1, left: 8 });
  expect(sold).toEqual({ packages: 1, hours: 10, extra: 2 });
});

it("a package that is over adds nothing to the one in force", async () => {
  t.tables.plan_grants = [
    grant({ created_at: at(-200), starts_at: at(-200), expires_at: at(-100) }),
    grant(),
  ];
  expect((await loadPrivate(NOW)).students[0].bought).toBe((await student()).bought);
});

it("reads past a thousand sessions", async () => {
  t.tables.bookings = [
    ...Array.from({ length: 1200 }, () => session(-1, { student_id: id(9) })),
    session(-2, { status: "completed" }),
  ];
  expect((await loadPrivate(NOW)).students[0].used).toBe(1);
});

it("tells two students of one name apart, on the page and on Today", async () => {
  const colin = { role: "student", first_name: "Colin", last_name: "Test" };
  t.tables.users.push(
    { ...colin, id: id(5), clerk_id: "c_5", email: "colin5@example.test" },
    { ...colin, id: id(6), clerk_id: "c_6", email: "colin6@example.test" }
  );
  t.tables.plan_grants.push(grant({ user_id: "c_5" }), grant({ user_id: "c_6" }));
  const both = ["Colin Test, colin5@example.test", "Colin Test, colin6@example.test"];
  const { waiting, students } = await loadPrivate(NOW);
  expect(waiting.map((s) => s.name)).toEqual(both);
  expect(students.map((s) => s.name)).toEqual(["Maya Test"]);
  expect((await waitingForTutor()).map((s) => s.name)).toEqual(both);
});

it("tells two of one name apart in the calendar: students, and tutors", async () => {
  const two = (n: number, role: string, first_name: string) => ({
    id: id(n),
    clerk_id: `c_${n}`,
    role,
    first_name,
    last_name: "Test",
    email: `${first_name.toLowerCase()}${n}@example.test`,
  });
  t.tables.users.push(
    two(5, "student", "Colin"),
    two(6, "student", "Colin"),
    two(7, "tutor", "Ray"),
    two(8, "tutor", "Ray")
  );
  t.tables.bookings = [
    session(1, { student_id: id(5), tutor_id: id(7) }),
    session(2, { student_id: id(6), tutor_id: id(8) }),
    session(3),
  ];
  expect((await loadPrivate(NOW)).calendar.map((c) => [c.student, c.tutor])).toEqual([
    ["Colin Test, colin5@example.test", "Ray Test, ray7@example.test"],
    ["Colin Test, colin6@example.test", "Ray Test, ray8@example.test"],
    ["Maya Test", "Tia Test"],
  ]);
  // and on Today, where the same student twice is one person
  t.tables.live_events = [];
  t.tables.bookings[2] = session(1.5, { student_id: id(5), tutor_id: id(7) });
  expect((await loadNextUp(NOW)).map((n) => [n.title, n.what])).toEqual([
    ["Colin Test, colin5@example.test", "With Ray Test, ray7@example.test"],
    ["Colin Test, colin5@example.test", "With Ray Test, ray7@example.test"],
    ["Colin Test, colin6@example.test", "With Ray Test, ray8@example.test"],
  ]);
});
