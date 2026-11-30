// S2 and P4: a payout request checks its method, claims only sessions still pending (a second
// request at the same moment moves no money), and gives Stripe an idempotency key.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  claimed: 2,
  updates: [] as { table: string; row: Record<string, unknown>; eqs: [string, unknown][] }[],
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "tutor_clerk" }) }));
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
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async () => ({}),
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const self = () => chain;
      for (const k of ["select", "eq", "in"]) chain[k] = vi.fn(self);
      chain.maybeSingle = async () => ({
        data: {
          id: "t1",
          role: "tutor",
          email: "t@x.co",
          stripe_connect_account_id: "acct_1",
          stripe_payouts_enabled: true,
        },
      });
      chain.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({
          data: [
            { id: "s1", payout_amount: 50, tutor_hours: 1 },
            { id: "s2", payout_amount: 50, tutor_hours: 1 },
          ],
        }).then(ok);
      chain.insert = () => ({
        select: () => ({ single: async () => ({ data: { id: "req-1" }, error: null }) }),
      });
      chain.update = (row: Record<string, unknown>) => {
        const u = { table, row, eqs: [] as [string, unknown][] };
        db.updates.push(u);
        const c: Record<string, unknown> = {};
        c.in = () => c;
        c.eq = (k: string, v: unknown) => (u.eqs.push([k, v]), c);
        c.select = async () => ({
          data: Array.from({ length: db.claimed }, (_, i) => ({ id: `s${i + 1}` })),
        });
        c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
        return c;
      };
      return chain;
    },
  }),
}));

import { actionRequestPayout } from "./payout-actions";

beforeEach(() => {
  db.claimed = 2;
  db.updates = [];
  vi.clearAllMocks();
});

describe("actionRequestPayout", () => {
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
