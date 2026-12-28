// One payment (the Cohort, Private 10, Private 20): written only while its payment stands. Made-up ids.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  event: {} as unknown,
  charge: { refunded: false, disputed: false } as Record<string, unknown>,
  retrieve: vi.fn(),
  grant: vi.fn(async () => undefined),
  schedule: vi.fn(async () => "sub_sched_1"),
  sale: vi.fn(async () => undefined),
  endPlans: vi.fn(async () => undefined),
}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    webhooks: { constructEventAsync: async () => m.event },
    paymentIntents: { retrieve: m.retrieve },
  },
}));
vi.mock("@/lib/billing/welcome", () => ({ welcomeStudent: vi.fn() }));
vi.mock("@/lib/mail/billing", () => ({ planEnded: vi.fn() }));
vi.mock("@/lib/plans", () => ({ recordPurchaseGrant: m.grant }));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/schedule/hours", () => ({ recordHoursPayment: vi.fn() }));
vi.mock("@/lib/reserve/service", () => ({
  settleReservation: vi.fn(),
  reservationExpired: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/installment-schedule", () => ({
  scheduleCohortInstallments: m.schedule,
}));
vi.mock("@/lib/billing/stripe-events", () => ({ alertCheckoutSale: m.sale }));
vi.mock("@/lib/billing/installments-ended", () => ({ onInstallmentsChange: vi.fn() }));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => false,
  endPlanOrAlert: m.endPlans,
  replacesRenewing: () => true,
  alertCohortOverPrivate: vi.fn(),
}));
vi.mock("@/lib/checkout/plan-pay", () => ({ alertCohortPackage: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));
import { POST } from "./route";

const send = async () =>
  (
    await POST(
      new Request("https://example.invalid/api/stripe/webhook", {
        method: "POST",
        headers: { "stripe-signature": "made-up" },
        body: "{}",
      })
    )
  ).status;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.charge = { refunded: false, disputed: false };
  m.retrieve.mockImplementation(async () => ({ latest_charge: m.charge }));
});

it.each(["cohort", "private-10", "private-20"])(
  "%s: only while its payment stands",
  async (planId) => {
    m.event = {
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_1",
          mode: "payment",
          payment_status: "paid",
          payment_intent: "pi_1",
          metadata: {
            userId: "user_1",
            planId,
            term: planId === "cohort" ? "installments" : "once",
          },
        },
      },
    };
    for (const gone of [{ refunded: true }, { disputed: true }]) {
      m.charge = { refunded: false, disputed: false, ...gone };
      expect(await send()).toBe(200);
    }
    for (const step of [m.grant, m.schedule, m.sale, m.endPlans])
      expect(step).not.toHaveBeenCalled();
    // Stripe could not be asked: nothing is written, and Stripe sends its message again
    m.retrieve.mockRejectedValueOnce(new Error("made-up failure"));
    expect(await send()).toBe(500);
    expect(m.grant).not.toHaveBeenCalled();
    // it stands, a part of it refunded or not: the purchase is written
    m.charge = { refunded: false, disputed: false, amount_refunded: 100 };
    expect(await send()).toBe(200);
    expect(m.grant).toHaveBeenCalledTimes(1);
    expect(m.schedule).toHaveBeenCalledTimes(planId === "cohort" ? 1 : 0);
  }
);
