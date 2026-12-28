// A package refused because the student was on the Cohort is refunded; later, off the Cohort, the same
// paid page link must not hand out the hours.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  cohort: true,
  grant: vi.fn(async () => ({ grant: { startsAt: "2027-06-01T00:00:00Z" } })),
}));
const charge = { refunded: false, disputed: false, amount: 149500, amount_refunded: 0 };
vi.mock("@/lib/integrations/stripe/client", () => ({
  createPlanPaySession: vi.fn(),
  stripe: {
    customers: { update: vi.fn() },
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
  openRenewal: vi.fn(),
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
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { CHECKOUT_NOTICES, insteadOfWelcome } from "@/lib/checkout/notices";
import { confirmPlanPaid, planPayment } from "@/lib/checkout/plan-pay";
const ID = "cs_test_refund1234567";
beforeEach(() => {
  h.cohort = true;
  Object.assign(charge, { refunded: false, disputed: false, amount_refunded: 0 });
  h.grant.mockClear();
});
/** The line the page shows in place of the welcome. */
const said = async () =>
  insteadOfWelcome((await planPayment("user_1", ID, "https://example.com"))!.state);
it("a package given back is not granted by opening its page again", async () => {
  expect(await confirmPlanPaid("user_1", ID)).toEqual({ state: "refused" });
  expect(h.grant).not.toHaveBeenCalled();
  charge.refunded = true;
  charge.amount_refunded = 149500; // the founder refunds it
  h.cohort = false; // the class ends, or its seat is refunded
  expect(await confirmPlanPaid("user_1", ID)).toEqual({ state: "returned" });
  expect(h.grant).not.toHaveBeenCalled();
});

it("a page opened again after a refund or a dispute says that, to a student never on the Cohort", async () => {
  h.cohort = false;
  for (const back of ["refunded", "disputed"] as const) {
    Object.assign(charge, { refunded: false, disputed: false, [back]: true });
    expect(await said()).toBe(CHECKOUT_NOTICES["payment-back"]);
  }
  expect(CHECKOUT_NOTICES["payment-back"]).not.toMatch(/cohort|we'll refund/i);
  expect(h.grant).not.toHaveBeenCalled();
});
it("a Cohort student is told a refund is coming only until it has been made", async () => {
  expect(await said()).toBe(CHECKOUT_NOTICES["cohort-refund"]);
  charge.refunded = true;
  expect(await said()).toBe(CHECKOUT_NOTICES["payment-back"]);
});
it("a package whose payment stands gets its welcome", async () => {
  h.cohort = false;
  expect(await said()).toBeNull();
  expect(h.grant).toHaveBeenCalled();
});
