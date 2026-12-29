// A student whose Cohort seat has not opened yet keeps their own study plan on Today, placed in the class or
// not (founder, 2026-12-28). Invented students.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadPortalData, startPortalReads } from "./load";

const now = Date.now();
const today = dayKey(now);
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();

/** On Free or Pro, with a deposit whose class starts in `starts` days. */
async function open(plan: "pro" | "free", placed: boolean, more: Record<string, unknown[]> = {}) {
  const taught = taughtStudent("cohort", now);
  const db = memorySupabase({
    ...memoryStudent({ nowMs: now, plan }),
    plan_grants: [
      {
        id: "00000000-0000-4000-8000-0000000000d1",
        user_id: MADE_UP.clerkId,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_test_invented",
        sponsor_user_id: null,
        starts_at: ago(2),
        expires_at: null,
        revoked_at: null,
        created_at: ago(2),
      },
    ],
    cohort_deposits: [
      {
        checkout_session_id: "cs_test_invented",
        program_id: null,
        cohort_id: null,
        start_day: addDayKey(today, 60),
        paid_at: ago(2),
        paid_in_full_at: null,
        opens_at: null,
      },
    ],
    ...(placed
      ? {
          cohorts: [{ ...taught.cohorts[0], tier: "small_group", sat_date: addDayKey(today, 120) }],
          cohort_members: taught.cohort_members.map((m) => ({ ...m, joined_at: ago(1) })),
        }
      : {}),
    ...more,
  } as never);
  state.db = db;
  const early = startPortalReads(MADE_UP.clerkId, now, true);
  const ctx = (await studentContextFor(MADE_UP.clerkId, false, early.onAccount))!;
  return { ctx, data: await loadPortalData(ctx, early, { sittings: "none" }) };
}
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

describe("Today, while the seat waits to open", () => {
  it.each(["pro", "free"] as const)("a student on %s keeps it once placed", async (plan) => {
    for (const placed of [false, true]) {
      const { ctx, data } = await open(plan, placed);
      expect(ctx.cohortOpens).toBeDefined();
      expect(ctx.hasTutor).toBe(placed);
      expect(data.plan).toBe("practice");
      expect(data.homework?.plan).toBeDefined();
      expect(data.homework?.work.some((w) => w.task)).toBe(true);
      expect(data.homework?.failed).toBeFalsy();
    }
  });

  it("shows what the class sets beside the plan", async () => {
    const { cohort_homework } = taughtStudent("cohort", now);
    const { data } = await open("pro", true, { cohort_homework });
    expect(data.homework?.plan).toBeDefined();
    expect(data.homework?.work.map((w) => w.name)).toContain("Read the guide");
  });

  it("a student with a tutor of their own still has the tutor's homework", async () => {
    const { tutor_assignments } = taughtStudent("cohort", now);
    const { data } = await open("pro", true, { tutor_assignments });
    expect(data.homework?.plan).toBeUndefined();
  });
});
