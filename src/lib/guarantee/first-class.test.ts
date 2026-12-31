// A Cohort paid for after its first class has no guarantee (founder, 2026-12-31). Made-up people, in memory.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { PlanGrant } from "@/lib/plans/plan-data";

const m = vi.hoisted(() => ({ client: null as unknown, bought: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/plans", async (real) => ({
  ...(await real<typeof import("@/lib/plans")>()),
  getClaimPurchases: async () => m.bought,
  taughtPurchases: async () => m.bought as unknown as PlanGrant[],
  getPlan: async () => ({ planId: "cohort", sources: [] }),
}));
import { loadGuarantee, sendGuaranteeClaim } from "./claim-store";
import { boughtLate } from "./first-class";
import { lateBuyers } from "./late-buyers";
import { untypedAdmin } from "@/lib/school/db";

const FIRST = "2027-01-04T23:00:00Z";
const SAT = "2027-03-06";
const REPORT = "00000000-0000-4000-8000-0000000000a1";
const STUDENT = { id: "u1", clerkId: "clerk_1" };
const NOW = new Date("2027-03-20T18:00:00Z");

/** Two classes held, a start, and a final report under the target. */
const tables = () => ({
  users: [{ id: "u1", clerk_id: "clerk_1", role: "student" }],
  plan_grants: [
    {
      user_id: "clerk_1",
      plan_id: "cohort",
      source: "purchase",
      starts_at: "2027-01-10T18:00:00Z",
      revoked_at: null,
    },
  ],
  cohort_members: [
    {
      cohort_id: "k1",
      user_id: "u1",
      joined_at: "2027-01-09T18:00:00Z",
      left_at: null as string | null,
    },
  ],
  cohorts: [{ id: "k1", sat_date: SAT }],
  sessions: [
    { id: "s0", cohort_id: "k1", scheduled_start: FIRST, status: "completed" },
    { id: "s1", cohort_id: "k1", scheduled_start: "2027-01-11T23:00:00Z", status: "completed" },
  ],
  guarantee_starts: [
    {
      id: "g1",
      student_clerk_id: "clerk_1",
      score: 1180,
      source: "report",
      set_at: FIRST,
      voided_at: null,
    },
  ],
  score_reports: [
    {
      id: REPORT,
      student_clerk_id: "clerk_1",
      kind: "after",
      created_at: "2027-03-19T18:00:00Z",
      read_total: 1200,
      read_test_date: SAT,
      corrected_at: null,
      review_verdict: null,
    },
  ],
  seat_reservations: [] as Record<string, unknown>[],
  cohort_deposits: [] as Record<string, unknown>[],
  guarantee_claims: [] as Record<string, unknown>[],
  class_attendance: [],
  live_event_rsvps: [],
  live_events: [],
  exam_sittings: [],
  quiz_runs: [],
  tutor_homework: [],
  bookings: [],
  session_attendance: [],
  review_sets: [],
});
let t = tables();
const open = () => {
  m.client = memorySupabase(t).client;
};
const paid = (boughtAt: string) => {
  m.bought = [{ id: "g1", ref: "cs_test_1", plan: "cohort", satDay: SAT, paidSat: SAT, boughtAt }];
};
beforeEach(() => {
  t = tables();
  paid("2027-01-10T18:00:00Z");
  open();
});

describe("a Cohort paid for after its first class", () => {
  it("has no guarantee: nothing is counted for them, and no claim is taken", async () => {
    expect(await loadGuarantee(STUDENT, NOW)).toMatchObject({
      late: true,
      result: null,
      why: "late",
    });
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, NOW)).toEqual({
      ok: false,
      why: "late",
    });
    expect(t.guarantee_claims).toEqual([]);
    expect([...(await lateBuyers(untypedAdmin(), ["clerk_1"], NOW))]).toEqual(["clerk_1"]);
  });

  it("goes by the payment, not the seat: one paid in time is covered however late it was given", async () => {
    paid("2027-01-04T22:59:00Z");
    expect((await loadGuarantee(STUDENT, NOW))?.late).toBe(false);
    // the plan was written days later, and the payment's own record is what counts
    paid("2027-01-10T18:00:00Z");
    t.cohort_deposits = [{ checkout_session_id: "cs_test_1", paid_at: "2027-01-03T18:00:00Z" }];
    open();
    expect((await loadGuarantee(STUDENT, NOW))?.late).toBe(false);
    expect((await lateBuyers(untypedAdmin(), ["clerk_1"], NOW)).size).toBe(0);
  });

  it("is left to the founder when the student was moved, and a claim that stands is not taken back", async () => {
    t.cohort_members.push({
      cohort_id: "k2",
      user_id: "u1",
      joined_at: "2027-01-20T18:00:00Z",
      left_at: null,
    });
    open();
    expect(await loadGuarantee(STUDENT, NOW)).toMatchObject({ late: false, byHand: true });
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, NOW)).toEqual({ ok: true });
    expect(t.guarantee_claims[0].standing).toMatchObject({
      eye: expect.arrayContaining([
        "paid on January 10, 2027, after the first class of January 4, 2027 had begun",
      ]),
    });
  });
});

describe("the rule", () => {
  const rule = (at: string, over = {}) =>
    boughtLate({
      paid: { at, reserved: false },
      firstAt: FIRST,
      satDay: SAT,
      plain: true,
      ...over,
    });

  it("begins with the first class, and leaves a page opened before it to the founder", () => {
    expect(rule("2027-01-04T22:59:59Z")).toEqual({ late: false, eye: [] });
    expect(rule("2027-01-04T23:20:00Z")).toMatchObject({ late: false, eye: [expect.any(String)] });
    expect(rule("2027-01-04T23:40:00Z")).toEqual({ late: true, eye: [] });
  });

  it("never refuses a seat from Reserve, which was not told", () => {
    const at = "2027-01-10T18:00:00Z";
    expect(rule(at, { paid: { at, reserved: true } })).toMatchObject({
      late: false,
      eye: [expect.any(String)],
    });
  });

  it("asks the founder when no first class is on record, unless it was paid before the program's week", () => {
    const satDay = "2027-05-01";
    expect(rule("2027-02-01T18:00:00Z", { firstAt: null, satDay }).eye).toEqual([]);
    expect(rule("2027-04-01T18:00:00Z", { firstAt: null, satDay }).eye).toEqual([
      "paid on April 1, 2027, and no first class is on record",
    ]);
  });
});
