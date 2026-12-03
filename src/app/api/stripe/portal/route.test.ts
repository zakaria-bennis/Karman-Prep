import { beforeEach, expect, it, vi } from "vitest";
type Row = {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  status: string;
  created_at: string;
};
const m = vi.hoisted(() => ({
  rows: [] as Row[],
  lookupError: null as null | Error,
  update: vi.fn(),
  stripeUpdate: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "synthetic" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { subscriptions: { update: m.stripeUpdate } },
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  portalConfiguration: async () => "bpc_fixture",
}));
// A small `subscriptions` table: eq() filters, order() sorts and limit() cuts, so the tests prove
// the query the route sends as well as the row it picks.
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: (column: keyof Row, value: string) => ({
          order: (by: keyof Row, { ascending }: { ascending: boolean }) => ({
            limit: async (n: number) => {
              const data = m.rows
                .filter((r) => r[column] === value)
                .sort((a, b) => (a[by] < b[by] ? -1 : 1) * (ascending ? 1 : -1))
                .slice(0, n);
              return { data: m.lookupError ? null : data, error: m.lookupError };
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
let day = 0;
const row = (id: string, status: string, user = "synthetic"): Row => ({
  user_id: user,
  stripe_customer_id: `cus_${id}`,
  stripe_subscription_id: id,
  status,
  created_at: `2026-11-${String(++day).padStart(2, "0")}T00:00:00Z`,
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NODE_ENV", "production");
  day = 0;
  m.lookupError = null;
  m.rows = [row("sub_fixture", "active")];
  m.stripeUpdate.mockResolvedValue({ status: "active", cancel_at_period_end: true });
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it.each(["active", "trialing"])(
  "retains %s access when cancellation is scheduled",
  async (status) => {
    m.rows = [row("sub_fixture", status)];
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
  m.rows = [row("sub_dev_fixture", "active")];
  expect((await POST(request())).status).toBe(400);
  expect(m.update).not.toHaveBeenCalled();
  expect(m.stripeUpdate).not.toHaveBeenCalled();
});
it("an old canceled row and a newer active one: the active one", async () => {
  m.rows = [row("sub_old", "canceled"), row("sub_new", "active")];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_new", { cancel_at_period_end: true });
});
it("a canceled row newer than an active one: the active one", async () => {
  m.rows = [row("sub_active", "active"), row("sub_canceled", "canceled")];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_active", { cancel_at_period_end: true });
});
it("an unpaid or expired row never wins over an older live one", async () => {
  m.rows = [
    row("sub_live", "past_due"),
    row("sub_unpaid", "unpaid"),
    row("sub_expired", "incomplete_expired"),
  ];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_live", { cancel_at_period_end: true });
});
it("two live rows: the newest", async () => {
  m.rows = [row("sub_older", "active"), row("sub_newer", "trialing")];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_newer", { cancel_at_period_end: true });
});
it("no live row: the newest of the rest", async () => {
  m.rows = [row("sub_first", "canceled"), row("sub_last", "unpaid")];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_last", { cancel_at_period_end: true });
});
it("never picks another student's row", async () => {
  m.rows = [row("sub_mine", "canceled"), row("sub_theirs", "active", "someone_else")];
  expect((await POST(request())).status).toBe(200);
  expect(m.stripeUpdate).toHaveBeenCalledWith("sub_mine", { cancel_at_period_end: true });
});
it("no row at all is still a 404", async () => {
  m.rows = [];
  expect((await POST(request())).status).toBe(404);
});
it("a read error is a 500", async () => {
  m.lookupError = new Error("Synthetic database rejection");
  expect((await POST(request())).status).toBe(500);
});
