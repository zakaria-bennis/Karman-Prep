import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The parent's guarantee in each state of its official start, through the real portal loader and the
 * real parent view with only the database faked (in memory): the saved start (guarantee_starts) and
 * nothing else, a waiting report, a void, and a failed read. The start, target and the
 * Requirements row come only from the official start (founder, 2026-12-08). Invented people and ids.
 */
const tables = vi.hoisted(() => ({}) as Record<string, Record<string, unknown>[]>);
/** When set, the saved-start read fails, as a database outage would. */
const outage = vi.hoisted(() => ({ seats: false }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase(tables).client;
  const client = {
    ...db,
    from: (t: string) =>
      t === "guarantee_starts" && outage.seats
        ? {
            select: () => ({ or: async () => ({ data: null, error: { message: "down" } }) }),
          }
        : db.from(t),
  };
  return { createAdminClient: () => client, createClient: async () => client };
});
vi.mock("@/lib/school/db", async () => {
  const { createAdminClient } = await import("@/lib/supabase/server");
  return { untypedAdmin: () => createAdminClient() };
});
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohortCached: vi.fn(async () => false) }));
vi.mock("@/lib/billing-portal/stripe", () => ({
  isPayer: vi.fn(),
  isPlaceholderCustomer: vi.fn(),
  mayCreateTestCustomer: vi.fn(),
}));

import { pageOf } from "@/app/dashboard/parent/_portal/nav";
import { loadParentView } from "./view-server";
import type { ParentContext } from "./server";

const KID = "user_invented_kid";
const NOW = "2026-11-20T15:00:00Z";

const ctx: ParentContext = {
  viewer: { userId: "parent", clerkId: "user_invented_parent", firstName: "Invented", email: null },
  isAdmin: false,
  viewingAs: false,
  children: [
    {
      id: "00000000-0000-4000-8000-0000000000a1",
      clerkId: KID,
      firstName: "Invented",
      name: "Invented Kid",
    },
  ],
};

const sitting = (form: number, at: string, total: number) => ({
  id: `sitting_${form}_${at}`,
  student_id: KID,
  form,
  started_at: at,
  completed_at: at,
  result: {
    total,
    reading: { score: total / 2, right: 30, scored: 54 },
    math: { score: total / 2, right: 25, scored: 44 },
  },
});

const report = (over: Record<string, unknown>) => ({
  id: "report_invented",
  student_clerk_id: KID,
  reservation_id: null,
  kind: "before",
  created_at: "2026-11-05T10:00:00Z",
  read_total: 1180,
  student_total: null,
  corrected_at: null,
  verdict: "looks-real",
  review_verdict: null,
  reviewed_at: null,
  ...over,
});

const saved = (score: number, source: "placement" | "report") => ({
  id: "00000000-0000-4000-8000-0000000000e1",
  student_clerk_id: KID,
  reservation_id: null,
  score,
  source,
  source_id: "00000000-0000-4000-8000-0000000000e2",
  set_at: "2026-11-01T15:00:00Z",
  voided_at: null,
});

function reset(extra: Record<string, Record<string, unknown>[]>) {
  for (const k of Object.keys(tables)) delete tables[k];
  Object.assign(tables, {
    users: [
      {
        id: "00000000-0000-4000-8000-0000000000a1",
        clerk_id: KID,
        first_name: "Invented",
        last_name: "Kid",
        role: "student",
        sat_test_date: "2027-03-06",
      },
    ],
    plan_grants: [
      {
        id: "00000000-0000-4000-8000-0000000000b1",
        user_id: KID,
        plan_id: "cohort",
        source: "purchase",
        source_ref: "cs_test_invented",
        sponsor_user_id: null,
        starts_at: "2026-10-01T00:00:00Z",
        expires_at: null,
        revoked_at: null,
        created_at: "2026-10-01T00:00:00Z",
      },
    ],
    // two practice exams: enough for a predicted score, never the start
    ...extra,
    exam_sittings: [
      sitting(1, "2026-11-07T15:00:00Z", 1100),
      sitting(2, "2026-11-14T15:00:00Z", 1240),
      ...(extra.exam_sittings ?? []),
    ],
  });
}

async function view() {
  const v = await loadParentView(ctx, ctx.children[0]!, {}, new Date(NOW));
  const c = v.child!;
  return {
    start: c.start,
    startWhy: c.startWhy,
    baseline: c.guarantee?.baseline ?? null,
    target: c.guarantee?.target ?? null,
    row: c.promise?.requirements.find((r) => r.key === "baseline"),
  };
}

describe("the parent's guarantee comes only from the official start", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(NOW));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("has no start, target or road from practice exams alone", async () => {
    reset({});
    expect(await view()).toMatchObject({ start: "none", baseline: null, target: null });
  });

  it("reads the saved start, and a later, higher practice exam does not move it", async () => {
    reset({ guarantee_starts: [saved(1150, "placement")] });
    const v = await view();
    expect(v).toMatchObject({ start: "in", baseline: 1150, target: 1310 });
    expect(v.row).toMatchObject({ value: "In", state: "met" });
  });

  it("reads only the saved start, never a report on file beside it", async () => {
    // a second, lower report sent later is on file; the saved start stays
    reset({
      guarantee_starts: [saved(1180, "report")],
      score_reports: [report({ read_total: 1010, created_at: "2026-11-15T10:00:00Z" })],
    });
    expect(await view()).toMatchObject({ start: "in", baseline: 1180, target: 1340 });
  });

  it("reads a waiting report as in review: no numbers, and the row says so", async () => {
    reset({ score_reports: [report({ verdict: null, read_total: null })] });
    const v = await view();
    expect(v).toMatchObject({ start: "review", startWhy: "report", baseline: null, target: null });
    expect(v.row).toMatchObject({ value: "In review", say: "" });
  });

  it("after a void with nothing in its place: in review, never the no-start state", async () => {
    reset({
      guarantee_starts: [{ ...saved(1180, "report"), voided_at: "2026-11-10T00:00:00Z" }],
      score_reports: [report({ review_verdict: "fake", reviewed_at: "2026-11-09T09:00:00Z" })],
    });
    const v = await view();
    // the fake report does not count: the family is told about the start, not a report
    expect(v).toMatchObject({ start: "review", startWhy: "voided", baseline: null, target: null });
    expect(v.row).toMatchObject({ value: "In review", say: "" });
  });

  it("a finished placement exam with its start not saved yet reads in review, never not taken", async () => {
    reset({ exam_sittings: [sitting(99, "2026-11-03T15:00:00Z", 1150)] });
    const v = await view();
    expect(v).toMatchObject({
      start: "review",
      startWhy: "placement",
      baseline: null,
      target: null,
    });
    expect(v.row).toMatchObject({ value: "In review" });
  });

  it("a report that counts, with its start not saved yet, reads in review", async () => {
    reset({ score_reports: [report({ read_test_date: "2026-10-04" })] });
    expect(await view()).toMatchObject({ start: "review", startWhy: "report", baseline: null });
  });

  it("claims nothing when the start cannot be read", async () => {
    reset({});
    outage.seats = true;
    const v = await view();
    outage.seats = false;
    expect(v).toMatchObject({ start: "unknown", startWhy: null, baseline: null, target: null });
    expect(v.row).toMatchObject({ value: "Not yet", state: "later", say: "" });
  });
});

describe("the parent's guarantee after the plan has ended", () => {
  const SAT = "2026-11-07";
  const claim = (over: Record<string, unknown>) => ({
    id: "claim_invented",
    student_clerk_id: KID,
    plan_id: "cohort",
    start_score: 1180,
    target: 1340,
    final_score: 1200,
    final_report_id: "report_final",
    result: "full",
    status: "submitted",
    remedy: null,
    reason: null,
    created_at: "2026-11-21T10:00:00Z",
    ...over,
  });
  /** The SAT was November 7, so the Cohort is over and its claim is open to January 6. */
  const after = async (
    now: string,
    claims: Record<string, unknown>[] = [],
    subscriptions: Record<string, unknown>[] = []
  ) => {
    vi.setSystemTime(new Date(now));
    reset({
      guarantee_starts: [saved(1180, "report")],
      guarantee_claims: claims,
      score_reports: claims.length
        ? [
            report({
              id: "report_final",
              kind: "after",
              created_at: "2026-11-20T10:00:00Z",
              read_total: 1200,
              read_test_date: SAT,
            }),
          ]
        : [],
    });
    tables.users[0].sat_test_date = SAT;
    if (subscriptions.length) {
      // on Pro toward a later SAT: the Cohort's own day is its class's
      tables.subscriptions = subscriptions;
      tables.users[0].sat_test_date = "2027-06-05";
      tables.cohorts = [{ id: "k1", tier: "small_group", sat_date: SAT }];
      tables.cohort_members = [
        {
          cohort_id: "k1",
          user_id: tables.users[0].id,
          joined_at: "2026-09-01T00:00:00Z",
          left_at: null,
        },
      ];
    }
    return (await loadParentView(ctx, ctx.children[0]!, {}, new Date(now))).child!;
  };
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("opens from the email that answers a claim, and says what came of it", async () => {
    const refused = await after("2026-12-20T15:00:00Z", [
      claim({ status: "refused", reason: "The name does not match." }),
    ]);
    expect(refused).toMatchObject({ planId: "free", guaranteed: false, promisePlan: "cohort" });
    expect(pageOf("guarantee", refused)).toBe("guarantee");
    expect(refused.guarantee).toMatchObject({ plan: "Cohort", baseline: 1180, target: 1340 });
    expect(refused.claim).toEqual({ status: "refused", say: "The name does not match." });

    // approved, long after the 60 days too
    const paid = await after("2027-03-01T15:00:00Z", [
      claim({ status: "approved", remedy: "refund" }),
    ]);
    expect(pageOf("guarantee", paid)).toBe("guarantee");
    expect(paid.claim?.status).toBe("approved");
    expect(paid.claim?.say).toBe(
      "The full amount you paid is refunded to your original payment method."
    );
  });

  it("gives way to Pro's own guarantee for a student who went on to Pro, once the claim days are over", async () => {
    const pro = {
      id: "sub_row_invented",
      user_id: KID,
      plan_id: "pro",
      status: "active",
      current_period_end: "2027-06-01T00:00:00Z",
      created_at: "2026-11-10T00:00:00Z",
      trial_end: null,
      canceled_at: null,
      stripe_subscription_id: "sub_invented",
    };
    const refused = [claim({ status: "refused", reason: "The name does not match." })];
    const inDays = await after("2026-12-20T15:00:00Z", refused, [pro]);
    expect(inDays).toMatchObject({ planId: "pro", promisePlan: "cohort" });
    const later = await after("2027-03-01T15:00:00Z", refused, [pro]);
    expect(later.pro).not.toBeNull();
    expect(later).toMatchObject({ promise: null, claim: null });
  });

  it("stays through the claim's 60 days with nothing sent, and goes after them", async () => {
    expect(pageOf("guarantee", await after("2026-12-20T15:00:00Z"))).toBe("guarantee");
    const late = await after("2027-01-20T15:00:00Z");
    expect(late.promise).toBeNull();
    expect(pageOf("guarantee", late)).toBe("home");
  });
});
