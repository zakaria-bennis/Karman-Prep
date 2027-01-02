import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  processingError: false,
  saveError: false,
  nextRow: true,
  attempts: 0,
  event: null as null | { id: string; type: string; data: { object: Record<string, unknown> } },
  signatureOk: true,
  enabledNow: true,
  payout: null as null | Record<string, unknown>,
  /** Found only by the id the payout itself carries: Stripe never answered for it. */
  named: null as null | Record<string, unknown>,
  alert: vi.fn(async (..._a: unknown[]) => {}),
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
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: m.alert }));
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
      let byName = false;
      let status: unknown;
      const named = () => (status === undefined || m.named?.status === status ? m.named : null);
      const query = {
        insert: () => query,
        select: () => query,
        update: (row: Record<string, unknown>) => {
          updating = true;
          m.writes.push({ table, row });
          return query;
        },
        in: async () => ({ error: null }),
        is: () => query,
        neq: () => query,
        maybeSingle: async () => ({
          data: table === "users" ? TUTOR : byName ? named() : m.payout,
          error: null,
        }),
        eq: (column: string, value: unknown) => (
          (byName ||= column === "id"),
          (status = column === "status" ? value : status),
          table === "users" && updating
            ? Promise.resolve({
                error: m.processingError ? new Error("Synthetic processing failure") : null,
              })
            : query
        ),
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
const TUTOR = {
  first_name: "Theo",
  last_name: "Marsh",
  email: "theo@example.invalid",
  stripe_connect_account_id: "acct_1",
};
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
  m.named = null;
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
  m.payout = { id: "req", status: "failed", session_ids: ["s1"], stripe_payout_id: "po_fixture" };
  expect((await POST(request())).status).toBe(200);
  expect(m.writes.map((w) => w.table)).toEqual(["webhook_events"]);
});

const bounced = {
  id: "evt_failed",
  type: "payout.failed",
  data: {
    object: {
      id: "po_1",
      failure_message: "The account is closed",
      metadata: { request_id: "req" },
    },
  },
};
const request1 = {
  id: "req",
  status: "paid",
  notes: null as string | null,
  stripe_payout_id: "po_1" as string | null,
  tutor_user_id: "t1",
  session_ids: ["s1"],
  total_amount: 100,
  net_amount: 98,
};
const done = () => m.writes.filter((w) => w.table !== "webhook_events");

it("tells the founder once when the bank sends a payout back days later, with who, what and where", async () => {
  m.event = bounced;
  m.payout = request1;
  expect((await POST(request())).status).toBe(200);
  expect(done().map((w) => w.row.status ?? w.row.payout_status)).toEqual(["failed", "approved"]);
  expect(m.alert).toHaveBeenCalledOnce();
  const [key, kind, text] = m.alert.mock.calls[0] as [string, string, { lines: string[] }];
  // the key the payout itself uses: the same request is told once, whichever sees it first
  expect([key, kind]).toEqual(["payout-failed:req", "payout-failed"]);
  expect(text.lines.join(" ")).toMatch(/Theo Marsh \$100\.00.*acct_1.*\$98\.00.*account is closed/);
});
it("a second word of the same bounce opens nothing again once the founder has settled it", async () => {
  m.event = bounced;
  m.payout = { ...request1, notes: "payout failed: The account is closed" };
  expect((await POST(request())).status).toBe(200);
  expect(done()).toEqual([]);
  expect(m.alert).not.toHaveBeenCalled();
});
it("keeps the news of a payout that failed before its id was written down", async () => {
  m.named = { ...request1, status: "pending_approval", notes: null, stripe_payout_id: null };
  m.event = bounced;
  expect((await POST(request())).status).toBe(200);
  expect(done().map((w) => w.row.status ?? w.row.payout_status)).toEqual(["failed", "approved"]);
  expect(done()[0].row.stripe_payout_id).toBe("po_1");
});

it("finds the request of a payout Stripe never answered for, by the id the payout carries", async () => {
  m.named = { ...request1, status: "failed", notes: "payout_unclear: x", stripe_payout_id: null };
  m.event = { ...bounced, type: "payout.paid" };
  expect((await POST(request())).status).toBe(200);
  expect(done().map((w) => w.row.status ?? w.row.payout_status)).toEqual(["paid", "paid"]);
  expect(done()[0].row.stripe_payout_id).toBe("po_1");
  m.writes = [];
  m.event = bounced;
  expect((await POST(request())).status).toBe(200);
  expect(m.alert).toHaveBeenCalledOnce();
});
