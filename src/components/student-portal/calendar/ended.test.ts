// A session its tutor has ended is over on the student's Home too, and the next one is what Home shows.
// Made-up people.
import { afterEach, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { realWeek } from "@/app/dashboard/student/_portal/homeworkData";
import { reopenSession } from "@/lib/attendance/ended";
import { homeworkOf } from "@/lib/portal/homework";
import { studentContextFor } from "@/lib/student/context";
import { loadCalendar } from "./load";

const MIN = 60_000;
const now = Date.parse("2027-01-06T22:30:00Z");
const at = (minutes: number) => new Date(now + minutes * MIN).toISOString();
const ENDED = [{ booking_id: "b-1", ended_at: at(-5) }];
const ROOM = "https://zoom.us/j/1";

/** What Home has: each session's start and minutes, and the one its button shows. */
async function home(ends: object[], { again = false, unread = false } = {}) {
  const tables = memoryStudent({ nowMs: now, plan: "private-10" });
  const me = tables.users.find((u) => u.clerk_id === MADE_UP.clerkId)!;
  const one = (id: string, start: number) => ({
    ...{ id, tutor_id: "t-1", student_id: me.id, plan_tier: "private", status: "scheduled" },
    ...{ scheduled_start: at(start), scheduled_end: at(start + 60) },
    ...{ reschedule_count: 0, zoom_join_url: ROOM },
  });
  tables.bookings = [one("b-1", -30), one("b-2", 2 * 24 * 60)];
  tables.session_ends = ends as never;
  const db = memorySupabase(tables, { fails: (table) => unread && table === "session_ends" });
  state.client = db.client;
  if (again) await reopenSession(db.client as never, "b-1");
  const ctx = (await studentContextFor(MADE_UP.clerkId))!;
  const calendar = await loadCalendar(ctx, now);
  const reads = { items: [], cohort: null, reviews: [], starts: [], failed: false };
  const done = { dailyDone: false, challengeDone: false };
  const { classes } = homeworkOf(reads as never, calendar, done, 0, now, "UTC");
  // as Homework.tsx finds the one its button shows
  const today = new Date("2027-01-06T00:00:00");
  const days = [0, 1].flatMap((w) => realWeek(w, { work: [], classes }, today));
  const next = days.find((d) => d.classAt && d.classAt + d.session! * MIN > now);
  return { minutes: classes.map((c) => c.minutes), next: next?.classAt, join: next?.classJoin };
}

afterEach(() => void vi.restoreAllMocks());

it("shows the next session once the tutor has ended the one under way", async () => {
  expect(await home(ENDED)).toMatchObject({
    minutes: [25, 60],
    next: now + 2 * 24 * 60 * MIN,
  });
});

it("shows the session under way while nobody ended it, and when its tutor opened it again", async () => {
  const live = { minutes: [60, 60], next: now - 30 * MIN, join: ROOM };
  expect(await home([])).toMatchObject(live);
  expect(await home(ENDED, { again: true })).toMatchObject(live);
});

it("keeps to the planned end when the ends could not be read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const shown = await home(ENDED, { unread: true });
  expect(shown).toMatchObject({ minutes: [60, 60], next: now - 30 * MIN, join: ROOM });
});
