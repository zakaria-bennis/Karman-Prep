// One pick rule for "this person's subscription", and the readers that use it, for a person with an
// ended plan and a running one (an old canceled Practice, then Pro).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type Tables } from "@/lib/parent/fake-db.testkit";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planIds: [] }) }));
vi.mock("@/lib/progress-glance/server", () => ({ loadScoreHistory: vi.fn() }));
vi.mock("@/lib/school/homework", () => ({ listSchoolHomeworkForStudent: vi.fn() }));
vi.mock("@/lib/student/skill-levels-server", () => ({
  loadRunAnswers: vi.fn(),
  loadSkillAnswers: vi.fn(),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => fakeDb(t.tables as Tables, () => new Date()).db,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => fakeDb(t.tables as Tables, () => new Date()).db,
}));

import { pickSubscription } from "./subscription-pick";
import { childHasDailyReport } from "@/lib/parent/daily-report";
import { planBilling, tutorStripeCustomerId } from "@/lib/tutor-affiliate/plan-bridge";

const row = (status: string, day: number, extra: Record<string, unknown> = {}) => ({
  status,
  created_at: `2026-11-${String(day).padStart(2, "0")}T00:00:00Z`,
  ...extra,
});

describe("pickSubscription (rows newest first)", () => {
  it("the newest live row wins over a newer ended one", () => {
    const rows = [row("canceled", 20), row("active", 10)];
    expect(pickSubscription(rows)).toBe(rows[1]);
  });
  it("trialing and past due count as live; unpaid and expired do not", () => {
    expect(pickSubscription([row("unpaid", 3), row("past_due", 2)])?.status).toBe("past_due");
    expect(pickSubscription([row("incomplete_expired", 3), row("trialing", 2)])?.status).toBe(
      "trialing"
    );
  });
  it("no live row: the newest; no rows: null", () => {
    expect(pickSubscription([row("canceled", 3), row("unpaid", 2)])?.status).toBe("canceled");
    expect(pickSubscription([])).toBeNull();
    expect(pickSubscription(null)).toBeNull();
  });
});

describe("readers, for a person with a canceled row and an active one", () => {
  beforeEach(() => {
    t.tables = {};
  });

  it("daily report: a canceled Practice row and an active Pro row still get the report", async () => {
    t.tables.subscriptions = [
      row("active", 10, { user_id: "kid", tier: "pro" }),
      row("canceled", 20, { user_id: "kid", tier: "practice" }),
    ];
    const child = { id: "u-kid", clerkId: "kid", firstName: "Kid", name: "Kid Doe" };
    expect(await childHasDailyReport(child)).toBe(true);
  });

  it("tutor plan: the active row's status and customer, not the newer canceled one", async () => {
    t.tables.users = [{ id: "u-tutor", clerk_id: "tutor" }];
    t.tables.subscriptions = [
      row("active", 10, {
        user_id: "tutor",
        plan_id: "tutor-affiliate",
        stripe_customer_id: "cus_live",
        current_period_end: "2027-01-01T00:00:00Z",
      }),
      row("canceled", 20, {
        user_id: "tutor",
        plan_id: "tutor-affiliate",
        stripe_customer_id: "cus_old",
        current_period_end: null,
      }),
    ];
    expect(await planBilling.subscriptionFor("u-tutor")).toEqual({
      status: "active",
      currentPeriodEnd: "2027-01-01T00:00:00Z",
    });
    expect(await tutorStripeCustomerId("tutor")).toBe("cus_live");
  });
});
