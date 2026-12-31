// The day's report on a Private student's own Schedule: always their own, whoever they ask for, and without what
// the tutor wrote to the parents.
import { beforeEach, expect, it, vi } from "vitest";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";
import { dayKeyIn } from "@/lib/daily-ten/day";
import { addDayKey } from "@/lib/dates/calendar-days";

const state = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  user: null as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: state.user }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { actionMyDay } from "./my-day-actions";

const now = Date.now();
const today = dayKeyIn(new Date(now), "America/Chicago");

beforeEach(() => {
  state.user = MADE_UP.clerkId;
  state.db = memorySupabase({
    ...memoryStudent({ nowMs: now, plan: "private-10" }),
    parent_session_notes: [
      {
        id: "n1",
        student_user_id: MADE_UP.userId,
        tutor_user_id: null,
        body: "What the tutor sent.",
        created_at: new Date(now).toISOString(),
      },
    ],
  });
});

it("reads today with no day given, and any day before it", async () => {
  const now = await actionMyDay({ day: null });
  expect(now?.report).toMatchObject({ day: today, isToday: true, tutorNote: null });
  expect(JSON.stringify(now)).not.toContain("What the tutor sent.");
  const before = await actionMyDay({ day: addDayKey(today, -1) });
  expect(before?.report.isToday).toBe(false);
  expect(before?.report.answered).toBeGreaterThan(0);
});

it("a day with no work is a report with nothing in it, never a failure", async () => {
  const got = await actionMyDay({ day: addDayKey(today, -400) });
  expect(got?.report).toMatchObject({ answered: 0, minutes: 0, accuracy: null, skills: [] });
});

it("answers nobody signed out, and nothing but a day", async () => {
  expect(await actionMyDay({ day: "yesterday" })).toBeNull();
  expect(await actionMyDay({ day: null, student: "other" } as never)).toBeNull();
  state.user = null;
  expect(await actionMyDay({ day: null })).toBeNull();
});
