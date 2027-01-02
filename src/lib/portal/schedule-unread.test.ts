// A student's sessions, classes and workshops when a read fails: the Schedule says it didn't load, never "Nothing
// booked", every hour free or "Matching you with a tutor", and a missing class is told on Homework. And the Join link
// of a session with no meeting of its own: the tutor's personal one, as the tutor and the parent have it.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData } from "./load";

const now = Date.now();
const iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
const LINK = "https://zoom.example/my/room";

/** A Private or a Cohort student with something booked, a workshop saved, and a tutor with a Zoom link of their own. */
function student(plan: "private-10" | "cohort") {
  const base =
    plan === "cohort" ? taughtStudent("cohort", now) : memoryStudent({ nowMs: now, plan });
  const tutor = plan === "cohort" ? (base.tutor_assignments[0].tutor_user_id as string) : "tutor-1";
  const slot = {
    tutor_id: tutor,
    scheduled_start: iso(5),
    scheduled_end: iso(6),
    status: "scheduled",
    zoom_join_url: null,
  };
  return {
    ...base,
    users:
      plan === "cohort"
        ? base.users
        : [...base.users, { id: tutor, clerk_id: "c_tutor", role: "tutor", first_name: "Tutor" }],
    tutor_assignments: [
      { id: "a1", student_user_id: MADE_UP.userId, tutor_user_id: tutor, ended_at: null },
    ],
    tutor_settings: [{ tutor_user_id: tutor, zoom_link: LINK }],
    bookings:
      plan === "cohort"
        ? []
        : [
            {
              ...slot,
              id: "b1",
              student_id: MADE_UP.userId,
              plan_tier: "private",
              reschedule_count: 0,
              credit_forfeited: false,
              created_at: iso(-50),
            },
          ],
    sessions:
      plan === "cohort" ? [{ ...slot, id: "s1", cohort_id: base.cohorts[0].id as string }] : [],
    live_events: [
      {
        id: "w1",
        kind: "workshop",
        title: "Mental math",
        host_user_id: null,
        starts_at: iso(48),
        ends_at: iso(49),
        join_url: null,
        cancelled_at: null,
      },
    ],
    live_event_rsvps: [{ event_id: "w1", user_id: MADE_UP.userId }],
  };
}

async function open(plan: "private-10" | "cohort", down: string | null = null, times = Infinity) {
  let failed = 0;
  state.db = memorySupabase(student(plan), {
    fails: (table) => table === down && failed++ < times,
  });
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  return loadPortalData(ctx, undefined, { sittings: "none" });
}

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

it("a Private session with no meeting of its own joins on the tutor's own link, on Homework too", async () => {
  const data = await open("private-10");
  expect(data.schedule?.account.sessions[0].joinUrl).toBe(LINK);
  expect(data.schedule?.tutor?.clerkId).toBe("c_tutor");
  expect(data.homework?.classes[0].joinUrl).toBe(LINK);
  expect(data.homework?.failed).toBe(false);
  expect(data.unread).toBeUndefined();
});

it("after a change of tutor, a session still booked with the earlier one joins in that one's room", async () => {
  const made = student("private-10");
  const tables = {
    ...made,
    users: [...made.users, { id: "tutor-0", clerk_id: "c_before", role: "tutor" }],
    bookings: [
      ...made.bookings,
      { ...made.bookings[0], id: "b0", tutor_id: "tutor-0", scheduled_start: iso(3) },
      { ...made.bookings[0], id: "b9", tutor_id: "tutor-9", scheduled_start: iso(9) },
    ],
    tutor_settings: [...made.tutor_settings, { tutor_user_id: "tutor-0", zoom_link: `${LINK}/0` }],
  };
  state.db = memorySupabase(tables);
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  const { schedule } = await loadPortalData(ctx, undefined, { sittings: "none" });
  const joins = schedule!.account.sessions.map((s) => [s.id, s.joinUrl]);
  // and never in the new tutor's, when the one who holds it has none
  expect(Object.fromEntries(joins)).toEqual({ b1: LINK, b0: `${LINK}/0`, b9: undefined });
});

it("a class with no meeting of its own does too", async () => {
  expect((await open("cohort")).homework?.classes[0].joinUrl).toBe(LINK);
});

it.each(["bookings", "tutor_assignments"])(
  "the Schedule is not drawn from a failed read of %s",
  async (table) => {
    const data = await open("private-10", table);
    expect(data.schedule).toBeNull();
    expect(data.unread).toContain("schedule");
    // and the rest of the page still opens
    expect(data.workshops).toHaveLength(1);
  }
);

it("a class that could not be read is told on Homework, and the workshops still show", async () => {
  const data = await open("cohort", "sessions");
  expect(data.homework?.failed).toBe(true);
  expect(data.unread).toContain("homework");
  expect(data.workshops[0].saved).toBe(true);
});

it("a saved spot is read once more when it fails, and is never told as not saved", async () => {
  expect((await open("cohort", "live_event_rsvps", 1)).workshops[0].saved).toBe(true);
  expect((await open("cohort", "live_event_rsvps")).workshops[0].saved).toBeNull();
});

it("a Private student on an outside tutor's code finds that tutor's sessions, and no hours go to them", async () => {
  const base = student("private-10");
  const outside = "outside-1";
  const own = { student_user_id: MADE_UP.userId, minutes: 60, canceled_at: null };
  state.db = memorySupabase({
    ...base,
    users: [
      ...base.users,
      { id: outside, clerk_id: "c_outside", role: "affiliate_tutor", first_name: "Joan" },
    ],
    tutor_affiliates: [{ id: "af1", tutor_user_id: outside }],
    tutor_affiliate_redemptions: [
      { affiliate_id: "af1", student_user_id: MADE_UP.userId, removed_at: null },
    ],
    tutor_own_sessions: [
      {
        ...own,
        id: "o1",
        tutor_user_id: outside,
        starts_at: iso(3),
        join_url: "https://zoom.example/o1",
      },
      // a tutor whose code they left
      { ...own, id: "o2", tutor_user_id: "outside-2", starts_at: iso(4), join_url: null },
    ],
  } as never);
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  const data = await loadPortalData(ctx, undefined, { sittings: "none" });
  expect(data.schedule?.outside).toMatchObject([
    { id: "o1", minutes: 60, outside: "Joan", joinUrl: "https://zoom.example/o1" },
  ]);
  expect(data.schedule?.account.sessions.map((s) => s.id)).toEqual(["b1"]);
  expect(data.homework?.classes.map((c) => c.joinUrl)).toEqual(["https://zoom.example/o1", LINK]);
});
