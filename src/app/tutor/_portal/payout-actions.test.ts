// S2 and P4: a payout request checks its method, claims only sessions still pending (a second
// request at the same moment moves no money), and gives Stripe an idempotency key. It pays only
// what the admin approved (src/lib/tutor-pay/rules.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  role: "tutor",
  school: [] as { user_id: string }[],
  claimed: 2,
  updates: [] as { table: string; row: Record<string, unknown>; eqs: [string, unknown][] }[],
  sessions: [] as Record<string, unknown>[],
  needsApproval: true,
}));
/** A session whose status went out and whose pay the admin approved. */
const approved = (id: string) => ({
  id,
  status: "completed",
  payout_amount: 50,
  tutor_hours: 1,
  payout_status: "pending",
  pay_approved_at: "2026-12-01T09:00:00Z" as string | null,
  pay_held_at: null as string | null,
});
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => db.needsApproval }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "tutor_clerk" }) }));
const view = vi.hoisted(() => ({ viewing: false }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ viewingAs: async () => view.viewing }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "x@y.z",
  resend: { emails: { send: vi.fn() } },
}));
const stripe = vi.hoisted(() => ({
  transferToConnectedAccount: vi.fn(async () => "tr_1"),
  createPayoutFromConnectedAccount: vi.fn(async () => "po_1"),
  fetchAccountStatus: vi.fn(),
}));
vi.mock("@/lib/integrations/stripe/connect", () => stripe);
const told = vi.hoisted(() => ({ alert: vi.fn(async (..._a: unknown[]) => {}), sentry: vi.fn() }));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: told.alert }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: told.sentry }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async () => ({}),
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      if (table === "school_members") chain.limit = async () => ({ data: db.school, error: null });
      const self = () => chain;
      for (const k of ["select", "eq", "in", "or", "order", "range"]) chain[k] = vi.fn(self);
      chain.maybeSingle = async () => ({
        data: {
          id: "t1",
          role: db.role,
          email: "t@x.co",
          stripe_connect_account_id: "acct_1",
          stripe_payouts_enabled: true,
        },
      });
      chain.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          data: db.sessions,
        }).then(ok);
      chain.insert = () => ({
        select: () => ({ single: async () => ({ data: { id: "req-1" }, error: null }) }),
      });
      chain.update = (row: Record<string, unknown>) => {
        const u = { table, row, eqs: [] as [string, unknown][] };
        db.updates.push(u);
        const c: Record<string, unknown> = {};
        c.in = (k: string, v: unknown) => (u.eqs.push([k, v]), c);
        c.is = (k: string, v: unknown) => (u.eqs.push([k, v]), c);
        c.eq = (k: string, v: unknown) => (u.eqs.push([k, v]), c);
        c.or = () => c;
        c.neq = (k: string, v: unknown) => (u.eqs.push([`neq ${k}`, v]), c);
        c.not = (k: string, _op: string, v: unknown) => (u.eqs.push([`not ${k}`, v]), c);
        c.select = async () => ({ data: db.sessions.slice(0, db.claimed) });
        c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
        return c;
      };
      return chain;
    },
  }),
}));

import { actionPayOut, actionRequestPayout } from "./payout-actions";

beforeEach(() => {
  db.claimed = 2;
  db.updates = [];
  db.role = "tutor";
  db.school = [];
  db.sessions = [approved("s1"), approved("s2")];
  db.needsApproval = true;
  vi.clearAllMocks();
});

describe("actionRequestPayout", () => {
  it("pays nothing to a school's staff, whose school pays them, whatever account they have", async () => {
    db.school = [{ user_id: "t1" }];
    // said for what it is: trying again never helps
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "school_staff" });
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
    expect(db.updates).toEqual([]);
  });

  it("pays out only what the admin approved, never pay that waits or is on hold", async () => {
    db.sessions = [
      approved("s1"),
      { ...approved("s2"), pay_approved_at: null },
      { ...approved("s3"), pay_held_at: "2026-12-01T10:00:00Z" },
    ];
    db.claimed = 1;
    const r = await actionRequestPayout("standard");
    expect(r.gross_amount).toBe(50);
    const claim = db.updates.find((u) => u.row.payout_status === "requested")!;
    expect(claim.eqs).toContainEqual(["tutor_id", "t1"]);
    expect(claim.eqs).toContainEqual(["not pay_approved_at", null]);
    expect(claim.eqs).toContainEqual(["pay_held_at", null]);
    expect(claim.eqs).toContainEqual(["neq status", "cancelled"]);
    expect(claim.eqs).toContainEqual(["not payout_amount", null]);
  });

  it("with approval switched off by the admin, pays what waits but never what is on hold", async () => {
    db.needsApproval = false;
    db.sessions = [
      { ...approved("s1"), pay_approved_at: null },
      { ...approved("s2"), pay_held_at: "2026-12-01T10:00:00Z" },
    ];
    db.claimed = 1;
    const r = await actionRequestPayout("standard");
    expect(r.gross_amount).toBe(50);
  });

  it("has nothing to pay when nothing is approved", async () => {
    db.sessions = [{ ...approved("s1"), pay_approved_at: null }];
    await expect(actionRequestPayout("standard")).rejects.toThrow();
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
  });

  it("refuses a method that isn't instant or standard before anything else", async () => {
    await expect(actionRequestPayout("ach" as never)).rejects.toThrow("bad_method");
    expect(db.updates).toHaveLength(0);
  });

  it("moves no money when another request already claimed the sessions", async () => {
    db.claimed = 1;
    await expect(actionRequestPayout("standard")).rejects.toThrow("payout_in_progress");
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
    const claim = db.updates.find((u) => u.row.payout_status === "requested")!;
    expect(claim.eqs).toContainEqual(["payout_status", "pending"]);
    // only this request's own claims go back to pending
    const back = db.updates.find(
      (u) => u.table === "sessions" && u.row.payout_status === "pending"
    )!;
    expect(back.eqs).toContainEqual(["payout_request_id", "req-1"]);
  });

  it("a transfer Stripe refused puts the sessions back to be requested again", async () => {
    stripe.transferToConnectedAccount.mockRejectedValueOnce(
      Object.assign(new Error("No such destination"), { type: "StripeInvalidRequestError" })
    );
    await expect(actionRequestPayout("standard")).rejects.toThrow("transfer_failed");
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledTimes(1);
    expect(
      db.updates.some((u) => u.table === "sessions" && u.row.payout_status === "pending")
    ).toBe(true);
  });

  it("a timeout asks Stripe again with the same key, so a hidden transfer is found, not doubled", async () => {
    stripe.transferToConnectedAccount.mockRejectedValueOnce(
      Object.assign(new Error("timed out"), { type: "StripeConnectionError" })
    );
    const r = await actionRequestPayout("standard");
    expect(r.gross_amount).toBe(100);
    const keys = stripe.transferToConnectedAccount.mock.calls.map(
      (c) => (c as unknown as [{ idempotencyKey: string }])[0].idempotencyKey
    );
    expect(keys).toEqual(["tutor-transfer-req-1", "tutor-transfer-req-1"]);
  });

  /** stripe-node's error classes set `type` to their own name (node_modules/stripe/cjs/Error.js). */
  const stripeError = (type: string, message: string) =>
    Object.assign(new Error(message), { type });
  const reopened = () =>
    db.updates.some((u) => u.table === "sessions" && u.row.payout_status === "pending");

  it.each([
    ["too many requests", stripeError("StripeRateLimitError", "Too many requests")],
    ["the key still in use (409)", stripeError("StripeAPIError", "idempotency_key_in_use")],
    ["an idempotency error", stripeError("StripeIdempotencyError", "Keys for idempotent requests")],
  ])(
    "first try unclear, second refused with %s: the sessions stay claimed, never reopened",
    async (_why, second) => {
      stripe.transferToConnectedAccount
        .mockRejectedValueOnce(stripeError("StripeConnectionError", "timed out"))
        .mockRejectedValueOnce(second);
      await expect(actionRequestPayout("standard")).rejects.toThrow("transfer_unclear");
      expect(reopened()).toBe(false);
      expect(stripe.createPayoutFromConnectedAccount).not.toHaveBeenCalled();
    }
  );

  it("each try is one request: stripe-node's own retries are off on both tries", async () => {
    stripe.transferToConnectedAccount.mockRejectedValueOnce(
      stripeError("StripeConnectionError", "timed out")
    );
    await actionRequestPayout("standard").catch(() => undefined);
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledTimes(2);
    for (const [input] of stripe.transferToConnectedAccount.mock.calls as unknown as [
      { maxNetworkRetries?: number; idempotencyKey?: string },
    ][]) {
      expect(input.maxNetworkRetries).toBe(0);
      expect(input.idempotencyKey).toBe("tutor-transfer-req-1");
    }
  });

  it("a result still unclear tells the founder and Sentry, with the request, key and amount", async () => {
    const lost = stripeError("StripeConnectionError", "timed out");
    stripe.transferToConnectedAccount.mockRejectedValueOnce(lost).mockRejectedValueOnce(lost);
    await expect(actionRequestPayout("standard")).rejects.toThrow("transfer_unclear");
    expect(told.alert).toHaveBeenCalledOnce();
    const [key, , text] = told.alert.mock.calls[0] as [string, string, { lines: string[] }];
    expect(key).toBe("payout-unclear:req-1");
    expect(text.lines.join(" ")).toContain("tutor-transfer-req-1");
    expect(told.sentry).toHaveBeenCalledWith(
      "tutor transfer result unclear",
      expect.objectContaining({
        extra: expect.objectContaining({
          requestId: "req-1",
          idempotencyKey: "tutor-transfer-req-1",
          amount: 100,
        }),
      })
    );
  });

  it("a bank payout refused after the transfer tells the founder, and is never requested again", async () => {
    stripe.createPayoutFromConnectedAccount.mockRejectedValueOnce(
      stripeError("StripeInvalidRequestError", "No bank account")
    );
    await expect(actionRequestPayout("standard")).rejects.toThrow("payout_failed");
    expect(reopened()).toBe(false);
    expect(told.alert).toHaveBeenCalledOnce();
    const [key, , text] = told.alert.mock.calls[0] as [string, string, { lines: string[] }];
    expect(key).toBe("payout-failed:req-1");
    expect(text.lines.join(" ")).toMatch(/\$100\.00.*acct_1.*No bank account/);
    expect(stripe.createPayoutFromConnectedAccount).toHaveBeenCalledTimes(1);
  });

  it("a dropped connection to the bank payout is asked about again with the same key, once", async () => {
    stripe.createPayoutFromConnectedAccount.mockRejectedValueOnce(
      stripeError("StripeConnectionError", "timed out")
    );
    expect((await actionRequestPayout("standard")).gross_amount).toBe(100);
    const tries = stripe.createPayoutFromConnectedAccount.mock.calls as unknown as [
      { idempotencyKey: string; maxNetworkRetries: number },
    ][];
    expect(tries.map(([t]) => [t.idempotencyKey, t.maxNetworkRetries])).toEqual([
      ["tutor-payout-req-1", 0],
      ["tutor-payout-req-1", 0],
    ]);
    expect(told.alert).not.toHaveBeenCalled();
  });

  it("a bank payout still unclear is never called refused: the founder looks first, and pays once", async () => {
    stripe.createPayoutFromConnectedAccount
      .mockRejectedValueOnce(stripeError("StripeConnectionError", "timed out"))
      // a refusal now says nothing about the first try
      .mockRejectedValueOnce(stripeError("StripeRateLimitError", "Too many requests"));
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "payout_unclear" });
    expect(reopened()).toBe(false);
    expect(told.alert).toHaveBeenCalledOnce();
    const [key, , text] = told.alert.mock.calls[0] as [
      string,
      string,
      { subject: string; lines: string[] },
    ];
    expect(key).toBe("payout-unclear:req-1");
    expect(text.subject).toContain("may or may not have gone");
    const words = text.lines.join(" ");
    expect(words).toMatch(/Look first.*acct_1.*req-1.*don't pay it again/);
    expect(words).not.toMatch(/did not reach|refused/);
  });

  it("a refused transfer tells nobody: the sessions are simply free to request again", async () => {
    stripe.transferToConnectedAccount.mockRejectedValueOnce(
      stripeError("StripeInvalidRequestError", "No such destination")
    );
    await expect(actionRequestPayout("standard")).rejects.toThrow("transfer_failed");
    expect(told.alert).not.toHaveBeenCalled();
  });

  it("still unclear after asking again: the sessions stay claimed and the request is failed", async () => {
    const lost = Object.assign(new Error("timed out"), { type: "StripeConnectionError" });
    stripe.transferToConnectedAccount.mockRejectedValueOnce(lost).mockRejectedValueOnce(lost);
    await expect(actionRequestPayout("standard")).rejects.toThrow("transfer_unclear");
    // never back to pending, where a new request would transfer them a second time
    expect(
      db.updates.some((u) => u.table === "sessions" && u.row.payout_status === "pending")
    ).toBe(false);
    expect(db.updates.some((u) => u.table === "payout_requests" && u.row.status === "failed")).toBe(
      true
    );
    expect(stripe.createPayoutFromConnectedAccount).not.toHaveBeenCalled();
  });

  it("pays once, with idempotency keys from the request", async () => {
    const r = await actionRequestPayout("standard");
    expect(r.gross_amount).toBe(100);
    expect(stripe.transferToConnectedAccount).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: "tutor-transfer-req-1" })
    );
    expect(stripe.createPayoutFromConnectedAccount).toHaveBeenCalledWith(
      expect.objectContaining({ idempotencyKey: "tutor-payout-req-1" })
    );
  });
});

describe("actionPayOut (what the Pay button calls)", () => {
  it("answers with the refusal's code instead of throwing, so Pay can say why", async () => {
    expect(await actionPayOut("ach" as never)).toEqual({ ok: false, code: "bad_method" });
  });

  it("sends back an empty code, never the text, for an error that is not one of its refusals", async () => {
    stripe.fetchAccountStatus.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await actionPayOut("instant")).toEqual({ ok: false, code: "" });
  });
});

describe("who may request a payout (unchanged by the viewing refusal)", () => {
  it("a tutor as themself still can", async () => {
    expect((await actionPayOut("standard")).ok).toBe(true);
    expect(stripe.transferToConnectedAccount).toHaveBeenCalled();
  });

  it("an affiliate tutor still cannot, as before (the role check is tutor or admin)", async () => {
    db.role = "affiliate_tutor";
    expect(await actionPayOut("standard")).toEqual({ ok: false, code: "forbidden" });
    expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
  });
});

describe("an admin only viewing as a tutor", () => {
  it("is refused before anything is read, written or sent to Stripe", async () => {
    view.viewing = true;
    try {
      expect(await actionPayOut("standard")).toEqual({ ok: false, code: "viewing" });
      await expect(actionRequestPayout("standard")).rejects.toThrow("viewing");
      expect(stripe.transferToConnectedAccount).not.toHaveBeenCalled();
      expect(stripe.createPayoutFromConnectedAccount).not.toHaveBeenCalled();
      expect(db.updates).toHaveLength(0);
    } finally {
      view.viewing = false;
    }
  });
});
