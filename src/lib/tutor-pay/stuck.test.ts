// A payout cut short halfway: the founder hears of it once, and no money is touched.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  send: vi.fn(async (_: { subject: string; text: string }) => ({ error: null })),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/mail/capture", () => ({ captured: async () => false }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "x@example.invalid",
  resend: { emails: { send: h.send } },
}));

import { tellStuckPayouts } from "./stuck";

type Row = Record<string, unknown>;
const NOW = Date.parse("2027-01-20T18:00:00Z");
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
let tables: Record<string, Row[]>;
const request = (id: string, over: Row = {}): Row => ({
  id,
  tutor_user_id: "t1",
  payment_method: "stripe",
  status: "pending_approval",
  requested_at: ago(40),
  total_amount: 120,
  net_amount: 120,
  ...over,
});
const has = (requests: Row[], sessions: Row[] = [], options: MemoryOptions = {}) => {
  tables = {
    users: [{ id: "t1", first_name: "Elena", stripe_connect_account_id: "acct_1" }],
    payout_requests: requests,
    sessions,
    webhook_events: [],
  };
  h.client = memorySupabase(tables, options).client;
};

beforeEach(() => {
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.invalid");
  vi.stubEnv("RESEND_API_KEY", "made-up");
  h.send.mockClear();
});

it("is told once, however often the job looks, and nothing is changed", async () => {
  has([request("r1")], [{ id: "s1", payout_status: "requested", payout_request_id: "r1" }]);
  const before = structuredClone([tables.sessions, tables.payout_requests]);
  await tellStuckPayouts(NOW);
  await tellStuckPayouts(NOW + 3_600_000);
  expect(h.send).toHaveBeenCalledOnce();
  const mail = h.send.mock.calls[0][0];
  expect(mail.subject).toBe("CHECK STRIPE: a tutor payout of $120.00 stopped halfway");
  expect(mail.text).toMatch(/Elena[^]*acct_1[^]*request_id r1/);
  expect([tables.sessions, tables.payout_requests]).toEqual(before);
});

it("leaves alone one that has just been asked for, and those that ended", async () => {
  has([
    request("new", { requested_at: ago(2) }),
    request("done", { status: "paid" }),
    request("back", { status: "cancelled" }),
  ]);
  expect(await tellStuckPayouts(NOW)).toBe(0);
  expect(h.send).not.toHaveBeenCalled();
});

it("finds sessions left held by a request that says it ended", async () => {
  has(
    [request("r1", { status: "cancelled" })],
    [{ id: "s1", payout_status: "requested", payout_request_id: "r1" }]
  );
  expect(await tellStuckPayouts(NOW)).toBe(1);
  expect(h.send).toHaveBeenCalledOnce();
});

it("does not stop the hourly job when it cannot read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  has([request("r1")], [], { fails: (table) => table === "payout_requests" });
  expect(await tellStuckPayouts(NOW)).toBe(0);
});

it("closes one whose sessions were given back, and tells nobody: they may be paid with another by now", async () => {
  has(
    [request("r1"), request("r2"), request("r3", { stripe_transfer_id: "tr_1" })],
    [{ id: "s1", payout_status: "requested", payout_request_id: "r2" }]
  );
  expect(await tellStuckPayouts(NOW)).toBe(2);
  expect(tables.payout_requests.map((r) => r.status)).toEqual([
    "cancelled",
    "pending_approval",
    // money may have moved
    "pending_approval",
  ]);
  const said = h.send.mock.calls.map(([mail]) => /request_id (r\d)/.exec(mail.text)?.[1]);
  expect(said).toEqual(["r2", "r3"]);
});

it("neither closes nor tells of one whose sessions could not be read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  has([request("r1")], [], { fails: (table, columns) => table === "sessions" && columns === "id" });
  expect(await tellStuckPayouts(NOW)).toBe(0);
  expect(tables.payout_requests[0].status).toBe("pending_approval");
  expect(h.send).not.toHaveBeenCalled();
});
