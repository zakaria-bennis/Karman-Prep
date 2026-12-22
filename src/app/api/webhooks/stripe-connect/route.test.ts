import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  processingError: false,
  saveError: false,
  nextRow: true,
  attempts: 0,
  event: null as null | { id: string; type: string; data: { object: Record<string, unknown> } },
  signatureOk: true,
  enabledNow: true,
  payout: null as null | { id: string; status: string; session_ids: string[] },
  writes: [] as { table: string; row: Record<string, unknown> }[],
}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "fixture@example.invalid",
  resend: { emails: { send: vi.fn() } },
}));
vi.mock("stripe", () => ({
  default: class {
    static createFetchHttpClient() {
      return {};
    }
    webhooks = {
      constructEventAsync: async () => {
        if (!m.signatureOk) throw new Error("no match");
        return (
          m.event ?? {
            id: "evt_fixture",
            type: "account.updated",
            data: { object: { id: "acct_fixture", payouts_enabled: true } },
          }
        );
      },
    };
    accounts = {
      retrieve: async (id: string) => ({ id, payouts_enabled: m.enabledNow }),
    };
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let updating = false;
      const query = {
        insert: () => query,
        select: () => query,
        update: (row: Record<string, unknown>) => {
          updating = true;
          m.writes.push({ table, row });
          return query;
        },
        in: async () => ({ error: null }),
        maybeSingle: async () => ({ data: m.payout, error: null }),
        eq: () =>
          table === "users"
            ? Promise.resolve({
                error: m.processingError ? new Error("Synthetic processing failure") : null,
              })
            : query,
        single: async () => ({
          data: !updating
            ? { id: "row_fixture", attempts: m.attempts, processed: false, gave_up_at: null }
            : m.nextRow
              ? { id: "row_fixture" }
              : null,
          error: updating && m.saveError ? new Error("Synthetic persistence failure") : null,
        }),
      };
      return query;
    },
  }),
}));
import { POST } from "./route";
const request = () =>
  new Request("https://example.invalid/api/webhooks/stripe-connect", {
    method: "POST",
    headers: { "stripe-signature": "synthetic" },
    body: "{}",
  });
beforeEach(() => {
  vi.clearAllMocks();
  m.processingError = false;
  m.saveError = false;
  m.nextRow = true;
  m.attempts = 0;
  m.event = null;
  m.signatureOk = true;
  m.enabledNow = true;
  m.payout = null;
  m.writes = [];
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_synthetic");
  vi.stubEnv("STRIPE_CONNECT_WEBHOOK_SECRET", "synthetic");
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "");
  vi.stubGlobal("fetch", () => {
    throw new Error("Network disabled in regression test");
  });
});
it("acknowledges processed Connect events after successful state persistence", async () => {
  expect((await POST(request())).status).toBe(200);
});
it.each(["success", "retry", "give-up"])(
  "does not acknowledge failed %s state persistence",
  async (phase) => {
    m.processingError = phase !== "success";
    m.attempts = phase === "give-up" ? 20 : 0;
    m.saveError = true;
    expect((await POST(request())).status).toBe(500);
  }
);
it("does not acknowledge missing state rows", async () => {
  m.nextRow = false;
  expect((await POST(request())).status).toBe(500);
});
it("refuses an event whose signature does not match, and writes nothing", async () => {
  m.signatureOk = false;
  expect((await POST(request())).status).toBe(401);
  expect(m.writes).toEqual([]);
});
it("saves the account as Stripe has it now, not as a late event saw it", async () => {
  m.enabledNow = false;
  expect((await POST(request())).status).toBe(200);
  expect(m.writes.find((w) => w.table === "users")?.row).toMatchObject({
    stripe_payouts_enabled: false,
  });
});
it("leaves a failed payout failed when its older paid event arrives late", async () => {
  m.event = { id: "evt_paid", type: "payout.paid", data: { object: { id: "po_fixture" } } };
  m.payout = { id: "req", status: "failed", session_ids: ["s1"] };
  expect((await POST(request())).status).toBe(200);
  expect(m.writes.map((w) => w.table)).toEqual(["webhook_events"]);
});
