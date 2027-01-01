// Email about a class goes to the students whose class is open to them (class-seat.ts). Invented people.
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  sent: vi.fn(async (_: { studentEmail: string }) => undefined),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.db.client }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "c_boss" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => "admin" }));
vi.mock("@/lib/integrations/resend/booking-emails", () => ({ sendBookingConfirmation: t.sent }));

import { POST as push } from "@/app/api/sessions/push/route";
import { deps } from "@/lib/session-reminders/cron";

const CLASS = "00000000-0000-4000-8000-0000000000c1";
const now = new Date("2026-12-28T18:00:00Z");
const person = (id: string, role: string) => ({
  id,
  clerk_id: `c_${id}`,
  role,
  email: `${id}@example.invalid`,
  first_name: id,
  last_name: "Lee",
  time_zone: null,
});
const seat = (id: string, revoked_at: string | null) => ({
  id,
  user_id: `c_${id}`,
  plan_id: "cohort",
  source: "purchase",
  source_ref: id,
  expires_at: null,
  revoked_at,
});
let tables: Record<string, Record<string, unknown>[]>;

beforeEach(() => {
  t.sent.mockClear();
  tables = {
    users: [
      ...["paid", "paused", "placed"].map((id) => person(id, "student")),
      person("tutor", "tutor"),
      person("mom", "parent"),
      person("dad", "parent"),
    ],
    cohorts: [{ id: CLASS, tier: "small_group", tutor_user_id: "tutor" }],
    cohort_members: ["paid", "paused", "placed"].map((user_id) => ({
      cohort_id: CLASS,
      user_id,
      left_at: null,
    })),
    plan_grants: [seat("paid", null), seat("paused", "2026-12-20T00:00:00Z")],
    sessions: [
      {
        id: "s1",
        cohort_id: CLASS,
        tutor_id: "tutor",
        status: "scheduled",
        scheduled_start: "2026-12-29T18:00:00Z",
      },
    ],
    bookings: [],
    live_events: [],
    parent_student_links: [
      { parent_user_id: "mom", student_user_id: "paid" },
      { parent_user_id: "dad", student_user_id: "paused" },
    ],
    session_reminder_log: [],
    session_reminder_stops: [],
  };
  t.db = memorySupabase(tables);
});

it("the day-before reminder, with the parents of the students in it", async () => {
  expect((await deps.coming(now)).map((r) => r.userId).sort()).toEqual(["mom", "paid", "placed"]);
});

it("a session an admin adds: everyone has it on record, and the link is emailed to the open seats", async () => {
  const res = await push(
    new NextRequest("https://k.test/x", {
      method: "POST",
      body: JSON.stringify({
        cohortId: CLASS,
        sessionStart: "2027-01-05T23:00:00Z",
        sessionEnd: "2027-01-06T00:00:00Z",
        zoomJoinUrl: "https://zoom.us/j/123456789",
      }),
    })
  );
  expect(await res.json()).toMatchObject({ pushed: 3, emailsQueued: 2, emailsFailed: 0 });
  expect(tables.bookings).toHaveLength(3);
  expect(t.sent.mock.calls.map(([m]) => m.studentEmail).sort()).toEqual([
    "paid@example.invalid",
    "placed@example.invalid",
  ]);
});

it("puts a class on each student's calendar as the class it is, and makes no pay for it", async () => {
  const req = new Request("http://x/api/sessions/push", {
    method: "POST",
    body: JSON.stringify({
      cohortId: CLASS,
      sessionStart: "2026-12-29T18:00:00Z",
      sessionEnd: "2026-12-29T19:00:00Z",
      zoomJoinUrl: "https://zoom.example/j/1",
    }),
  });
  expect((await push(req as never)).status).toBe(200);
  expect(tables.bookings).toHaveLength(3);
  for (const b of tables.bookings)
    expect(b).toMatchObject({ cohort_id: CLASS, plan_tier: "small_group" });
  // the class's own record is as it was, and there is no other
  expect(tables.sessions).toHaveLength(1);
  expect(tables.sessions[0].payout_status).toBeUndefined();
});
