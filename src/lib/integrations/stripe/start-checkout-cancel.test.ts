// Above Stripe's own Pay button, for a Cohort seat bought in the app: what comes back if it is canceled before
// the first class, with the day this seat's Pro opens (plans/cancel-words.ts).
import { afterEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  cohort: "44444444-4444-4444-8444-444444444444",
  create: vi.fn(async (_: unknown) => ({ url: "https://checkout.stripe.com/x" })),
}));
vi.mock("server-only", () => ({}));
vi.mock("./client", () => ({
  createCheckoutSession: m.create,
  createPlanPaySession: vi.fn(),
  findCustomer: async () => null,
  getCheckoutPrice: async () => ({ id: "price_1" }),
  getOrCreateCustomer: async () => ({ id: "cus_1" }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/billing-portal/stripe", () => ({ isPayer: async () => true }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", sources: [] }) }));
vi.mock("@/lib/plans/cohort-deposits", () => ({ classStartDay: async () => "2027-03-01" }));
vi.mock("@/lib/checkout/one-checkout", () => ({ openRenewal: async () => null }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => false,
  boughtCohort: async () => false,
  packageSaleEndsFor: async () => null,
  billedPlanNames: async () => [],
  endsOnPaymentLine: async () => null,
}));
vi.mock("@/lib/supabase/server", () => {
  const cohort = { status: "active", sat_date: "2027-05-01", ended_at: null, archived_at: null };
  const rows: Record<string, unknown> = {
    users: { id: "u1", role: "student" },
    cohort_members: { cohort_id: m.cohort, joined_at: "2027-01-01", cohort },
  };
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      maybeSingle: async () => ({ data: rows[table] ?? null, error: null }),
      then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
    };
    for (const step of ["select", "eq", "is", "order"]) query[step] = () => query;
    return query;
  };
  return { createAdminClient: () => ({ from }) };
});

import { startCheckout } from "./start-checkout";

afterEach(() => void vi.useRealTimers());

const open = async (at: string, payment: "full" | "installments") => {
  m.create.mockClear();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(at) });
  expect(
    await startCheckout("user_1", { plan: "cohort", cohortId: m.cohort, payment })
  ).toMatchObject({ ok: true });
  return m.create.mock.calls[0][0] as { notice: string; cancelRule: boolean };
};

it("names the day this seat opens, and marks the payment as sold on the rule", async () => {
  const full = await open("2027-01-10T18:00:00Z", "full");
  expect(full.notice).toContain("Free to cancel before February 1,");
  expect(full.cancelRule).toBe(true);
  const parts = await open("2027-01-10T18:00:00Z", "installments");
  expect(parts.notice).toContain("Free to cancel before February 15,");
});

it("says plainly that the deposit is kept when Pro opens right away", async () => {
  const { notice } = await open("2027-02-20T18:00:00Z", "installments");
  expect(notice).toContain("Pro opens right away with this seat.");
  expect(notice).toContain("the $95 deposit is kept. To cancel, write to billing@karmanprep.com.");
  expect(notice).not.toContain("Free to cancel");
});

it("says nothing once the class has begun: the rule is for before it", async () => {
  const late = await open("2027-03-10T18:00:00Z", "full");
  expect(late.notice ?? "").not.toMatch(/cancel/i);
  expect(late.cancelRule).toBe(false);
});
