// A package is granted only while its payment stands. Made-up people.
import { expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  cohort: true,
  grant: vi.fn(async () => ({ grant: { startsAt: "2027-06-01T00:00:00Z" } })),
}));
const charge = { refunded: false, disputed: false };
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createPlanPaySession: vi.fn(),
  stripe: {
    customers: { update: vi.fn() },
    disputes: { list: async () => ({ data: [{ status: "needs_response" }] }) },
    paymentIntents: { retrieve: async () => ({ latest_charge: charge }) },
    checkout: {
      sessions: {
        retrieve: async () => ({
          id: "cs_test_refund1234567",
          mode: "payment",
          status: "complete",
          payment_status: "paid",
          created: 1,
          customer: { id: "cus_1" },
          metadata: { userId: "user_1", planId: "private-10" },
          payment_intent: { id: "pi_1", status: "succeeded" },
        }),
      },
    },
  },
}));
vi.mock("@/lib/checkout/one-checkout", () => ({
  openCheckout: vi.fn(),
  closeOpenRenewals: vi.fn(),
}));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant: h.grant }));
vi.mock("@/lib/billing/stripe-events", () => ({ alertCheckoutSale: async () => {} }));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: async () => {} }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => h.cohort,
  packageSaleEndsFor: async () => null,
  paidInTime: () => true,
  firstNameOf: async () => null,
  endedLine: () => null,
  endReplacedPlans: async () => [],
  endsOnPaymentLine: async () => null,
}));
vi.mock("@/lib/chat/extras", () => ({ tutorOf: async () => null }));
vi.mock("@/lib/checkout/hours-twice", () => ({ hoursJustAdded: async () => [] }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { CHECKOUT_NOTICES } from "@/lib/checkout/notices";
import { confirmPlanPaid, planPayment } from "@/lib/checkout/plan-pay";

const ID = "cs_test_refund1234567";
it("a package is granted only while its payment stands", async () => {
  const cohort = { state: "refused", said: "cohort-refund" };
  expect(await confirmPlanPaid("user_1", ID)).toEqual(cohort);
  const returned = { state: "refused", said: "payment-returned" };
  for (const held of [true, false])
    for (const gone of [{ refunded: true }, { disputed: true }]) {
      h.cohort = held;
      Object.assign(charge, { refunded: false, disputed: false }, gone);
      expect(await confirmPlanPaid("user_1", ID)).toEqual(returned);
      expect(await planPayment("user_1", ID, "https://karman.test")).toMatchObject(returned);
    }
  expect(h.grant).not.toHaveBeenCalled();
  expect(CHECKOUT_NOTICES["payment-returned"]).not.toContain("Cohort");
  // true of a payment whose hours were added before it went back, too
  expect(CHECKOUT_NOTICES["payment-returned"]).toContain("this page adds no hours");
});

it("a package whose payment stands is granted", async () => {
  h.cohort = false;
  Object.assign(charge, { refunded: false, disputed: false });
  expect(await confirmPlanPaid("user_1", ID)).toMatchObject({ state: "paid" });
  expect(h.grant).toHaveBeenCalled();
});
