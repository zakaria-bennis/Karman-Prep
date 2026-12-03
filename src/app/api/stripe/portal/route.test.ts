import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ lookup: vi.fn(), update: vi.fn(), stripeUpdate: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "synthetic" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { subscriptions: { update: m.stripeUpdate } },
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  portalConfiguration: async () => "bpc_fixture",
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      // the route reads the student's rows newest first; each test gives one row, or a list
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async () => {
              const r = await m.lookup();
              return { ...r, data: r.data == null || Array.isArray(r.data) ? r.data : [r.data] };
            },
          }),
        }),
      }),
      update: m.update,
    }),
  }),
}));
import { POST } from "./route";
const request = () =>
  new Request("https://example.invalid/api/stripe/portal", {
    method: "POST",
    body: JSON.stringify({ action: "cancel" }),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NODE_ENV", "production");
  m.lookup.mockResolvedValue({
    data: {
      stripe_customer_id: "cus_fixture",
      stripe_subscription_id: "sub_fixture",
      status: "active",
    },
    error: null,
  });
  m.stripeUpdate.mockResolvedValue({ status: "active", cancel_at_period_end: true });
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it.each(["active", "trialing"])(
  "retains %s access when cancellation is scheduled",
  async (status) => {
    m.lookup.mockResolvedValue({
      data: { stripe_customer_id: "cus_fixture", stripe_subscription_id: "sub_fixture", status },
      error: null,
    });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ cancelAtPeriodEnd: true });
    expect(m.stripeUpdate).toHaveBeenCalledWith("sub_fixture", { cancel_at_period_end: true });
    expect(m.update).not.toHaveBeenCalled();
  }
);
it("does not change entitlement when Stripe fails", async () => {
  m.stripeUpdate.mockRejectedValue(new Error("Synthetic Stripe failure"));
  expect((await POST(request())).status).toBe(500);
  expect(m.update).not.toHaveBeenCalled();
});
it("cannot run the fake-subscription cancellation shortcut in production", async () => {
  m.lookup.mockResolvedValue({
    data: { stripe_customer_id: "cus_fixture", stripe_subscription_id: "sub_dev_fixture" },
    error: null,
  });
  expect((await POST(request())).status).toBe(400);
  expect(m.update).not.toHaveBeenCalled();
  expect(m.stripeUpdate).not.toHaveBeenCalled();
});
it("a student with an old canceled row and a new one manages the new one", async () => {
  m.lookup.mockResolvedValue({
    data: [
      { stripe_customer_id: "cus_new", stripe_subscription_id: "sub_new", status: "active" },
      { stripe_customer_id: "cus_old", stripe_subscription_id: "sub_old", status: "canceled" },
    ],
    error: null,
  });
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_new", { cancel_at_period_end: true });
});
it("a canceled row newer than an active one: the active one", async () => {
  m.lookup.mockResolvedValue({
    data: [
      { stripe_customer_id: "cus_a", stripe_subscription_id: "sub_canceled", status: "canceled" },
      { stripe_customer_id: "cus_b", stripe_subscription_id: "sub_active", status: "active" },
    ],
    error: null,
  });
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_active", { cancel_at_period_end: true });
});
it("no row at all is still a 404", async () => {
  m.lookup.mockResolvedValue({ data: [], error: null });
  expect((await POST(request())).status).toBe(404);
});
