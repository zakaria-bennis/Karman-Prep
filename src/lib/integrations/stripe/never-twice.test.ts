// Nothing is sold twice: one Cohort seat has one page to pay on, and Pro is not bought over Pro (2027-01-01).
import { beforeEach, expect, it, vi } from "vitest";

const COHORT = "44444444-4444-4444-8444-444444444444";
const m = vi.hoisted(() => ({
  pays: true,
  subs: [] as Record<string, unknown>[],
  closeOpenSeats: vi.fn(async () => false),
  createCheckoutSession: vi.fn(async () => ({ url: "https://checkout.stripe.com/x" })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/cohort-twice", () => ({ closeOpenSeats: m.closeOpenSeats }));
vi.mock("./client", () => ({
  createCheckoutSession: m.createCheckoutSession,
  findCustomer: async () => null,
  getCheckoutPrice: async () => ({ id: "price_1" }),
  getOrCreateCustomer: async () => ({ id: "cus_1" }),
}));
vi.mock("@/lib/billing-portal/stripe", () => ({ isPayer: async () => m.pays }));
vi.mock("@/lib/checkout/one-checkout", () => ({ openCheckout: async () => null }));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", sources: [] }) }));
vi.mock("@/lib/plans/cohort-deposits", () => ({
  classStartDay: async () => "2027-03-01",
  firstSessionOf: async () => null,
}));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => false,
  boughtCohort: async () => false,
  packageSaleEndsFor: async () => null,
  billedPlanNames: async () => [],
  endsOnPaymentLine: async () => null,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const seat = {
        cohort_id: COHORT,
        cohort: { status: "active", sat_date: "2027-06-05", ended_at: null, archived_at: null },
      };
      const row =
        table === "users"
          ? { id: "u1", role: "student" }
          : table === "cohort_members"
            ? seat
            : null;
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        order: () => query,
        maybeSingle: async () => ({ data: row, error: null }),
        then: (done: (value: unknown) => unknown) =>
          done({ data: table === "subscriptions" ? m.subs : [], error: null }),
      };
      return query;
    },
  }),
}));
import { startCheckout } from "./start-checkout";

const buy = () => startCheckout("user_1", { plan: "cohort", cohortId: COHORT });
beforeEach(() => {
  vi.clearAllMocks();
  m.subs = [];
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-02-01T12:00:00Z") });
});

it("closes the seat payment another tab left open before it opens a new one", async () => {
  expect(await buy()).toMatchObject({ ok: true });
  expect(m.closeOpenSeats).toHaveBeenCalledWith("cus_1", "user_1");
  expect(m.closeOpenSeats.mock.invocationCallOrder[0]).toBeLessThan(
    m.createCheckoutSession.mock.invocationCallOrder[0]
  );
});

it("opens no second seat payment while the first is on its way", async () => {
  m.closeOpenSeats.mockResolvedValueOnce(true);
  expect(await buy()).toMatchObject({
    ok: false,
    redirect: "/dashboard/student?page=account&folder=plan&said=seat-on-its-way",
  });
  expect(m.createCheckoutSession).not.toHaveBeenCalled();
});

it("Pro bought again goes to the plan screen, which says why", async () => {
  m.subs = [{ stripe_customer_id: "cus_9", status: "active", plan_id: "pro" }];
  expect(await startCheckout("user_1", { plan: "pro", term: "month" })).toMatchObject({
    ok: false,
    redirect: "/dashboard/student?page=account&folder=plan&said=own-pro",
  });
  // paid by a parent, only they can change it: the student is told whom to ask
  m.pays = false;
  expect(await startCheckout("user_1", { plan: "pro", term: "month" })).toMatchObject({
    redirect: "/dashboard/student?page=account&folder=plan&said=parent-pays",
  });
  m.pays = true;
});
