// A payout of a long list of sessions, and one whose notes the database does not take: every session is
// claimed by one request or by none, and no session is ever free to be paid a second time.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => true }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "tutor_clerk" }) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ viewingAs: async () => false }));
vi.mock("@/lib/mail/send", () => ({ sendMail: vi.fn(async () => true) }));
const stripe = vi.hoisted(() => ({
  transferToConnectedAccount: vi.fn(async (_: { amount: number }) => "tr_1"),
  createPayoutFromConnectedAccount: vi.fn(async () => "po_1"),
  fetchAccountStatus: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/connect", () => stripe);
const told = vi.hoisted(() => ({ alert: vi.fn(async (..._a: unknown[]) => {}) }));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: told.alert }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));

import { actionPayOut } from "./payout-actions";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
const session = (i: number, over: Row = {}): Row => ({
  id: `s${String(i).padStart(5, "0")}`,
  tutor_id: "t1",
  status: "scheduled",
  recap_email_sent: true,
  payout_status: "pending",
  payout_amount: 50,
  tutor_hours: 1,
  payout_request_id: null,
  pay_approved_at: "2026-12-01T09:00:00Z",
  pay_held_at: null,
  ...over,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => session(i));
const has = (sessions: Row[], options: MemoryOptions = {}) => {
  tables = {
    users: [
      {
        id: "t1",
        clerk_id: "tutor_clerk",
        role: "tutor",
        email: "t@example.invalid",
        stripe_connect_account_id: "acct_1",
        stripe_payouts_enabled: true,
      },
    ],
    sessions,
    payout_requests: [],
  };
  h.client = memorySupabase(tables, { maxIds: 200, ...options }).client;
};
const states = () => [...new Set(tables.sessions.map((s) => s.payout_status))];
const refused = (message: string) =>
  Object.assign(new Error(message), { type: "StripeInvalidRequestError" });

beforeEach(() => vi.clearAllMocks());

describe("a long list of sessions", () => {
  it.each([300, 1200])("%i are paid in one request", async (n) => {
    has(many(n));
    const got = await actionPayOut("standard");
    expect(got).toMatchObject({ ok: true, value: { gross_amount: n * 50, booking_count: n } });
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledOnce();
    expect(stripe.transferToConnectedAccount.mock.calls[0][0].amount).toBe(n * 50);
    expect(states()).toEqual(["paid"]);
    expect(tables.payout_requests).toEqual([
      expect.objectContaining({ status: "paid", total_amount: n * 50, stripe_payout_id: "po_1" }),
    ]);
  });

  it("all go back when Stripe refuses the transfer, and can be paid again", async () => {
    has(many(300));
    stripe.transferToConnectedAccount.mockRejectedValueOnce(refused("No such destination"));
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "transfer_failed" });
    expect(states()).toEqual(["pending"]);
    expect(await actionPayOut("standard")).toMatchObject({ ok: true });
  });

  it("none goes back when the bank payout is refused: the money is in the tutor's balance", async () => {
    has(many(300));
    stripe.createPayoutFromConnectedAccount.mockRejectedValueOnce(refused("No bank account"));
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "payout_failed" });
    expect(states()).toEqual(["approved"]);
  });

  it("two presses at once pay each session once", async () => {
    has(many(300));
    await Promise.all([actionPayOut("standard"), actionPayOut("standard")]);
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledOnce();
    expect(states()).toEqual(["paid"]);
  });
});

describe("what is claimed", () => {
  it("is only this tutor's approved pay", async () => {
    has([
      session(1),
      session(2, { tutor_id: "t2" }),
      session(3, { pay_approved_at: null }),
      session(4, { pay_held_at: "2026-12-02T09:00:00Z" }),
      session(5, { recap_email_sent: false }),
      session(6, { recap_email_sent: false, status: "no_show" }),
    ]);
    expect(await actionPayOut("standard")).toMatchObject({ value: { gross_amount: 100 } });
    expect(tables.sessions.map((s) => s.payout_status)).toEqual([
      "paid",
      "pending",
      "pending",
      "pending",
      "pending",
      "paid",
    ]);
  });

  it("is never a canceled session, and a missed one in full", async () => {
    has([
      session(1, { status: "cancelled" }),
      session(2, { status: "no_show", recap_email_sent: false }),
    ]);
    expect(await actionPayOut("standard")).toMatchObject({
      value: { gross_amount: 50, booking_count: 1 },
    });
    expect(tables.sessions.map((s) => s.payout_status)).toEqual(["pending", "paid"]);
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "no_eligible_sessions" });
  });

  it("is never a session with no amount: it waits, and is not marked paid", async () => {
    has([session(1, { payout_amount: null }), session(2)]);
    expect(await actionPayOut("standard")).toMatchObject({
      value: { gross_amount: 50, booking_count: 1 },
    });
    expect(tables.sessions.map((s) => s.payout_status)).toEqual(["pending", "paid"]);
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "zero_amount" });
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledOnce();
  });

  it("sends nothing when the amounts changed since they were added up", async () => {
    has(many(2), {
      refuses: (action, table) => {
        if (action === "update" && table === "sessions") tables.sessions[0].payout_amount = 10;
        return false;
      },
    });
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "payout_in_progress" });
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
    expect(states()).toEqual(["pending"]);
  });
});

describe("when the database does not answer", () => {
  it("a list that could not be read is not called nothing to pay", async () => {
    has(many(2), { fails: (table) => table === "sessions" });
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "" });
  });

  it("a claim it refused moves no money and is not called a payout in progress", async () => {
    has(many(2), { refuses: (_, table, row) => wrote(table, row) === "sessions requested" });
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "claim_failed" });
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
    expect(states()).toEqual(["pending"]);
  });

  it("paid is written again when the first try fails", async () => {
    let tries = 0;
    has(many(2), {
      refuses: (_, table, row) => wrote(table, row) === "sessions paid" && ++tries === 1,
    });
    expect(await actionPayOut("standard")).toMatchObject({ ok: true });
    expect(states()).toEqual(["paid"]);
    expect(told.alert).not.toHaveBeenCalled();
  });

  it("money that went out and could not be written down stays held, and the founder is told", async () => {
    has(many(2), { refuses: (_, table, row) => wrote(table, row) === "sessions paid" });
    expect(await actionPayOut("standard")).toMatchObject({ ok: true });
    expect(states()).toEqual(["requested"]);
    expect(told.alert).toHaveBeenCalledOnce();
    expect(JSON.stringify(told.alert.mock.calls[0])).toMatch(/payout-unclear:.*\$100\.00.*po_1/);
  });

  it("sessions that could not be freed after a refusal are told of: nothing was paid", async () => {
    has(many(2), { refuses: (_, table, row) => wrote(table, row) === "sessions pending" });
    stripe.transferToConnectedAccount.mockRejectedValueOnce(refused("No such destination"));
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "transfer_failed" });
    expect(states()).toEqual(["requested"]);
    expect(told.alert).toHaveBeenCalledOnce();
    expect(JSON.stringify(told.alert.mock.calls[0])).toContain("Nothing was paid");
  });
});

it("news from Stripe that the bank sent it back is not written over as paid", async () => {
  has(many(2));
  stripe.createPayoutFromConnectedAccount.mockImplementationOnce(async () => {
    tables.payout_requests[0].status = "failed";
    for (const s of tables.sessions) s.payout_status = "approved";
    return "po_1";
  });
  await actionPayOut("standard");
  expect(tables.payout_requests[0]).toMatchObject({ status: "failed", stripe_payout_id: "po_1" });
  expect(states()).toEqual(["approved"]);
});

/** "sessions paid": which table, and the state written. */
const wrote = (table: string, row: unknown) => {
  const { payout_status, status } = row as { payout_status?: string; status?: string };
  return `${table} ${payout_status ?? status}`;
};
