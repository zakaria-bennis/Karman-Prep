// A student's page names their class only for the tutor who leads it: someone else's could not be opened from
// there, so Assign never did. Invented rows only.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { TutorCaller } from "./access";

const m = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("./findings-server", () => ({ loadFindings: async () => null }));

import { loadStudentView } from "./student";

const caller = (userId: string, role: TutorCaller["role"] = "tutor"): TutorCaller => ({
  clerkId: `c_${userId}`,
  userId,
  role,
  kind: role === "affiliate_tutor" ? "affiliate" : "staff",
  first: "Tutor",
  name: "Tutor",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.db = memorySupabase({
    users: [{ id: "kid", clerk_id: "c_kid", role: "student", first_name: "Kid" }],
    cohorts: [{ id: "class-1", name: "Tuesday", tutor_user_id: "leads", archived_at: null }],
    cohort_members: [{ cohort_id: "class-1", user_id: "kid", left_at: null }],
  });
});

it.each([
  ["the tutor who leads it", caller("leads"), "class-1"],
  ["their Private tutor", caller("other"), null],
  ["an outside tutor", caller("other", "affiliate_tutor"), null],
  ["an admin", caller("boss", "admin"), "class-1"],
])("%s", async (_, who, cohortId) => {
  expect((await loadStudentView(who, "c_kid"))?.cohortId).toBe(cohortId);
});

it("gives no SAT date once the saved one has passed, also when the list of their dates can't be read", async () => {
  m.db = memorySupabase(
    {
      users: [{ id: "kid", clerk_id: "c_kid", role: "student", sat_test_date: "2026-11-07" }],
    },
    { fails: (table) => table === "student_test_dates" }
  );
  const on = async (day: string) =>
    (await loadStudentView(caller("other"), "c_kid", Date.parse(`${day}T18:00:00Z`)))?.sat.chosen;
  expect(await on("2026-11-06")).toEqual(["2026-11-07"]);
  expect(await on("2026-11-08")).toEqual([]);
});

it("says which session was ended early, until the time it was booked to", async () => {
  const now = Date.parse("2027-01-05T20:20:00Z");
  const booking = (id: string, start: string, end: string) => ({
    ...{ id, student_id: "kid", tutor_id: "other", cohort_id: null, plan_tier: "private" },
    ...{ status: "scheduled", scheduled_start: start, scheduled_end: end, recap_email_sent: false },
  });
  m.db = memorySupabase({
    users: [{ id: "kid", clerk_id: "c_kid", role: "student", first_name: "Kid" }],
    bookings: [
      booking("today", "2027-01-05T20:00:00Z", "2027-01-05T21:00:00Z"),
      booking("later", "2027-01-12T20:00:00Z", "2027-01-12T21:00:00Z"),
    ],
    session_ends: [{ booking_id: "today", ended_at: "2027-01-05T20:10:00Z" }],
  });
  const view = async (at: number) => (await loadStudentView(caller("other"), "c_kid", at))!;
  expect(await view(now)).toMatchObject({ ended: "today", next: { id: "later" } });
  expect((await view(now + 3_600_000)).ended).toBeUndefined();
});

it("one that runs past its end stays the one to join, until its tutor ends it or the next begins", async () => {
  const booking = (id: string, start: string, end: string) => ({
    ...{ id, student_id: "kid", tutor_id: "other", cohort_id: null, plan_tier: "private" },
    ...{ status: "scheduled", scheduled_start: start, scheduled_end: end, recap_email_sent: false },
  });
  const open = async (at: string, next: string, left = false) => {
    m.db = memorySupabase({
      users: [{ id: "kid", clerk_id: "c_kid", role: "student", first_name: "Kid" }],
      bookings: [
        booking("late", "2027-01-05T20:00:00Z", "2027-01-05T21:00:00Z"),
        booking("next", next, "2027-01-12T22:00:00Z"),
      ],
      session_visits: left
        ? [{ booking_id: "late", who: "room", what: "out", at: "2027-01-05T21:01:00Z" }]
        : [],
    });
    return (await loadStudentView(caller("other"), "c_kid", Date.parse(at)))?.next?.id;
  };
  const week = "2027-01-12T20:00:00Z";
  expect(await open("2027-01-05T21:05:00Z", week)).toBe("late");
  expect(await open("2027-01-05T21:16:00Z", week)).toBe("next");
  expect(await open("2027-01-05T21:05:00Z", week, true)).toBe("next");
  expect(await open("2027-01-05T21:05:00Z", "2027-01-05T21:00:00Z")).toBe("next");
});
