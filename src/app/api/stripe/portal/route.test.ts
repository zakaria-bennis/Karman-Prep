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
  portalSession: vi.fn(),
  /** The signed-in account pays for the plan (else a parent does). */
  payer: true,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "synthetic" }) }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { update: m.stripeUpdate },
    billingPortal: { sessions: { create: m.portalSession } },
  },
}));
vi.mock("@/lib/billing-portal/stripe", () => ({
  noCancelConfiguration: async () => "bpc_fixture",
  isPayer: async () => m.payer,
}));
// A small `subscriptions` table: eq() filters, order() sorts and limit() cuts, so the tests prove
// the query the route sends as well as the row it picks.
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: (column: keyof Row, value: string) => ({
          maybeSingle: async () => ({ data: { email: "student@example.invalid" }, error: null }),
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
  m.payer = true;
  m.rows = [row("sub_fixture", "active")];
  m.portalSession.mockResolvedValue({ url: "https://billing.example.invalid/session" });
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
// Ending a plan moved to Karman's own billing page (actionCancelPlan), which keeps the reason.
it("never cancels: it only opens Stripe's portal, whatever the body says", async () => {
  const res = await POST();
  expect(await res.json()).toEqual({ url: "https://billing.example.invalid/session" });
  expect(m.stripeUpdate).not.toHaveBeenCalled();
  expect(m.update).not.toHaveBeenCalled();
});
it("an old canceled row and a newer active one: the active one", async () => {
  m.rows = [row("sub_old", "canceled"), row("sub_new", "active")];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_new" })
  );
});
it("a canceled row newer than an active one: the active one", async () => {
  m.rows = [row("sub_active", "active"), row("sub_canceled", "canceled")];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_active" })
  );
});
it("an unpaid or expired row never wins over an older live one", async () => {
  m.rows = [
    row("sub_live", "past_due"),
    row("sub_unpaid", "unpaid"),
    row("sub_expired", "incomplete_expired"),
  ];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_live" })
  );
});
it("two live rows: the newest", async () => {
  m.rows = [row("sub_older", "active"), row("sub_newer", "trialing")];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_newer" })
  );
});
it("no live row: the newest of the rest", async () => {
  m.rows = [row("sub_first", "canceled"), row("sub_last", "unpaid")];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_last" })
  );
});
it("never picks another student's row", async () => {
  m.rows = [row("sub_mine", "canceled"), row("sub_theirs", "active", "someone_else")];
  expect((await POST()).status).toBe(200);
  expect(m.portalSession).toHaveBeenCalledWith(
    expect.objectContaining({ customer: "cus_sub_mine" })
  );
});
it("no row at all is still a 404", async () => {
  m.rows = [];
  expect((await POST()).status).toBe(404);
});
it("a read error is a 500", async () => {
  m.lookupError = new Error("Synthetic database rejection");
  expect((await POST()).status).toBe(500);
});
// review of PR 406 (2026-12-17): a plan a parent pays for opens nothing of theirs for the student
it("a student whose parent pays gets no Stripe page: the card and receipts are the parent's", async () => {
  m.payer = false;
  const res = await POST();
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({
    error: "Your parent pays for this plan. Ask them to change it.",
  });
  expect(m.portalSession).not.toHaveBeenCalled();
});
