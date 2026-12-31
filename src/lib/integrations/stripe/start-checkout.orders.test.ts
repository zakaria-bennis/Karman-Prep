// A private package whose student is named as it is paid (founder, 2026-12-30): a parent with nobody connected, and
// an account nobody has used yet. Nothing opens at Stripe here; the order's own page does that.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  role: "parent",
  used: false,
  cohort: false,
  meError: null as { message: string } | null,
  order: vi.fn(),
  open: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", sources: [] }) }));
vi.mock("@/lib/billing-portal/stripe", () => ({ isPayer: async () => true }));
vi.mock("@/lib/parent/account", () => ({ studentInUse: async () => m.used }));
vi.mock("@/lib/private-orders/store", () => ({
  siteOrder: m.order,
  sitePayPath: (o: { id: string }) => `/checkout/private?o=${o.id}`,
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  holdsCohort: async () => m.cohort,
  packageSaleEndsFor: async () => null,
  billedPlanNames: async () => [],
}));
vi.mock("./client", () => ({
  createPlanPaySession: m.open,
  createCheckoutSession: m.open,
  findCustomer: async () => null,
  getCheckoutPrice: async () => ({ id: "price_1" }),
  getOrCreateCustomer: async () => ({ id: "cus_1" }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        order: () => q,
        maybeSingle: async () => ({
          data: m.meError ? null : { id: "u1", role: m.role },
          error: m.meError,
        }),
        then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
      };
      return q;
    },
  }),
}));

import { startCheckout } from "./start-checkout";

const PAGE = { ok: true, url: "/checkout/private?o=order-1" };
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(m, { role: "parent", used: false, cohort: false, meError: null });
  m.order.mockResolvedValue({ id: "order-1" });
  m.open.mockResolvedValue({ id: "cs_test_own1234567" });
});

it("a parent with nobody connected names the student on the payment page", async () => {
  expect(await startCheckout("user_parent", { plan: "private-20" })).toEqual(PAGE);
  expect(m.order).toHaveBeenCalledWith(
    { id: "u1", email: "mari@example.com", name: "", phone: null },
    "private-20"
  );
  expect(m.open).not.toHaveBeenCalled();
});

it("an account nobody has used yet is asked whose the hours are; a used one pays for itself", async () => {
  m.role = "student";
  expect(await startCheckout("user_1", { plan: "private-10" })).toEqual(PAGE);
  m.used = true;
  expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({ ok: true });
  expect(m.order).toHaveBeenCalledTimes(1);
  expect(m.open).toHaveBeenCalledTimes(1);
});

it("a Cohort student is still refused", async () => {
  Object.assign(m, { role: "student", cohort: true });
  expect(await startCheckout("user_1", { plan: "private-10" })).toMatchObject({ ok: false });
  expect(m.order).not.toHaveBeenCalled();
});

it("an account that could not be read is never taken for a new one", async () => {
  m.meError = { message: "down" };
  await expect(startCheckout("user_parent", { plan: "private-20" })).rejects.toThrow("down");
  expect(m.order).not.toHaveBeenCalled();
  expect(m.open).not.toHaveBeenCalled();
});
