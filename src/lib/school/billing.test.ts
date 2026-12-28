// A school's renewal: one at a time, and a canceled one can be set up again.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  running: [] as { status: string; metadata: Record<string, string> }[],
  session: {} as Record<string, unknown>,
  create: vi.fn(async (_: unknown) => ({ url: "https://checkout.stripe.test" })),
  writes: [] as Record<string, unknown>[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { list: async () => ({ data: m.running }) },
    checkout: { sessions: { create: m.create, retrieve: async () => m.session } },
  },
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  appUrl: () => "https://app.test",
  createTestCustomer: vi.fn(),
  customerPortalUrl: vi.fn(),
  isPlaceholderCustomer: () => false,
  mayCreateTestCustomer: () => false,
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      update: (v: Record<string, unknown>) => ({
        eq: async () => (m.writes.push(v), { error: null }),
      }),
    }),
  }),
}));
vi.mock("./roster", () => ({ schoolStudentCount: async () => 12 }));

import type { SchoolContext } from "./access";
import { recordRenewal, renewalCheckoutUrl } from "./billing";
import { renewalIsSet } from "./terms";

const ctx = {
  school: { id: "school_1", stripeCustomerId: "cus_1", freeUntil: "2027-08-31" },
} as SchoolContext;
const ours = { school_id: "school_1" };

beforeEach(() => {
  m.running = [];
  m.writes = [];
  m.create.mockClear();
});

it("no second renewal while one is running", async () => {
  for (const status of ["trialing", "active", "past_due"]) {
    m.running = [{ status, metadata: ours }];
    expect(await renewalCheckoutUrl(ctx)).toBeNull();
  }
  expect(m.create).not.toHaveBeenCalled();
  // another plan on the same customer, or a renewal that never started, does not hold it up
  m.running = [
    { status: "active", metadata: {} },
    { status: "incomplete", metadata: ours },
  ];
  expect(await renewalCheckoutUrl(ctx)).toBe("https://checkout.stripe.test");
});

it("a canceled renewal counts as not set, so it can be set up again", () => {
  expect(["free_year", "canceled"].map(renewalIsSet)).toEqual([false, false]);
  expect(["renewal_set", "active", "past_due"].map(renewalIsSet)).toEqual([true, true, true]);
});

it("records the renewal just made, and not one that has ended since", async () => {
  m.session = {
    status: "complete",
    metadata: ours,
    subscription: { id: "sub_1", status: "canceled" },
  };
  expect(await recordRenewal(ctx, "cs_test_1")).toBe(false);
  expect(m.writes).toEqual([]);
  m.session = { ...m.session, subscription: { id: "sub_2", status: "active" } };
  expect(await recordRenewal(ctx, "cs_test_2")).toBe(true);
  m.session = { ...m.session, subscription: { id: "sub_3", status: "trialing" } };
  expect(await recordRenewal(ctx, "cs_test_3")).toBe(true);
  expect(m.writes).toMatchObject([
    { stripe_subscription_id: "sub_2", billing_status: "active" },
    { stripe_subscription_id: "sub_3", billing_status: "renewal_set" },
  ]);
});
