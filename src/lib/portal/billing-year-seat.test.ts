// Pro for 12 months in its free days beside a Cohort seat: the page names what will be taken (round 14 of the payment
// tests read "covers only the days left" and no sum), and what a shorter length would become. Invented ids only.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ sub: {} as object, preview: vi.fn(), opens: null as object | null }));
const at = (iso: string) => Date.parse(iso) / 1000;
const FIRST = "2027-01-05T06:00:00.000Z";
const OPENS = "2027-02-15T06:00:00.000Z";
const row = {
  ...{ user_id: "kid", stripe_customer_id: "cus_real", stripe_subscription_id: "sub_real" },
  ...{ plan_id: "pro", billing_term: "year", status: "trialing", current_period_end: FIRST },
  ...{ cancel_at_period_end: false, cancel_at: null },
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { retrieve: async () => m.sub },
    invoices: { list: async () => ({ data: [] }), createPreview: m.preview },
    customers: { retrieve: async () => ({ id: "cus_real" }) },
  },
}));
vi.mock("@/lib/checkout/pro-until-cohort", () => ({
  syncProWithCohort: vi.fn(),
  seatEndsYear: async () => null,
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ cohortOpens: m.opens, planIds: [] }) }));
vi.mock("./billing-payer", () => ({
  billingFor: async () => ({
    ok: true,
    student: { clerkId: "kid" },
    viewer: { clerkId: "mum", email: null, parent: true },
  }),
  pays: async () => true,
}));
vi.mock("./own-student", () => ({
  portalDb: () => ({
    from: () => {
      const q: Record<string, unknown> = {
        then: (done: (r: unknown) => unknown) => done({ data: [row], error: null }),
      };
      for (const step of ["select", "eq", "is", "in", "order", "limit"]) q[step] = () => q;
      return q;
    },
  }),
}));
const { actionBillingDetails } = await import("./billing-actions");

const sub = (over: object) => ({
  ...{ id: "sub_real", status: "trialing", created: at("2027-01-02T06:00:00Z"), metadata: {} },
  ...{ cancel_at_period_end: false, cancel_at: null, default_payment_method: null },
  items: { data: [{ current_period_end: at(FIRST) }] },
  ...over,
});
const view = async () => {
  const r = await actionBillingDetails({ child: "00000000-0000-4000-8000-000000000001" });
  if (!r.ok || !r.view) throw new Error("no view");
  return r.view;
};
beforeEach(() => {
  m.opens = { at: OPENS, full: false };
  m.preview.mockResolvedValue({ amount_due: 4486 });
});

it("names the sum of the one payment when the seat ends the plan", async () => {
  m.sub = sub({ cancel_at: at(OPENS), metadata: { ends_with_cohort: "1" } });
  const v = await view();
  expect([v.nextCents, v.cohortEndsOn]).toEqual([4486, OPENS]);
  expect(v.shorterEnds).toBeUndefined();
});

it("says what a shorter length becomes when the 12 months run past the seat", async () => {
  m.sub = sub({});
  const v = await view();
  expect(v.nextCents).toBeUndefined();
  expect(v.shorterEnds).toMatch(
    /^Your student's Cohort opens on February 15.*This plan ends that day\./
  );
  m.opens = null;
  expect((await view()).shorterEnds).toBeUndefined();
});
