// decideClaim and the two server actions: who may act, what is refused, and that a refund goes
// through Stripe before the claim is saved as paid.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claim: null as Record<string, unknown> | null,
  saved: [{ id: "c" }] as { id: string }[],
  updates: [] as Record<string, unknown>[],
  refund: null as { cents: number; reference: string } | null | Error,
  grants: [] as Record<string, unknown>[],
  admin: null as { clerkId: string } | null,
  userId: null as string | null,
  impersonating: false,
  sent: { ok: true } as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        update: (v: Record<string, unknown>) => {
          m.updates.push(v);
          return q;
        },
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: m.claim }),
        then: (ok: (v: unknown) => unknown) => ok({ data: m.saved, error: null }),
      };
      return q;
    },
  }),
}));
vi.mock("./pay", () => ({
  refundClaim: async (_claim: unknown, confirmedCents: number) => {
    if (m.refund instanceof Error) throw m.refund;
    if (m.refund && m.refund.cents !== confirmedCents) return "changed";
    return m.refund;
  },
}));
vi.mock("@/lib/plans", () => ({
  getPlan: vi.fn(),
  grantPlan: async (g: Record<string, unknown>) => void m.grants.push(g),
}));
vi.mock("@/lib/student/daily-ten", () => ({ dailyTenDays: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => ({ adminOrNull: async () => m.admin }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: m.userId }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({
    clerkId: id,
    isImpersonating: m.impersonating,
  }),
}));

import { actionDecideProClaim, actionSendProClaim } from "./actions";
import * as store from "./store";

const ID = "00000000-0000-4000-8000-0000000000c1";
const waiting = (remedy: "refund" | "pro-months") => ({
  id: ID,
  status: "submitted",
  remedy,
  student_clerk_id: "user_student",
  pro_guarantees: { start_day: "2026-09-01" },
});
const NOW = new Date("2026-12-19T18:00:00Z");
/** The admin agreed to the $207.00 that was on the screen. */
const PAID = { id: ID, decision: "paid", confirmed: 207 } as const;

beforeEach(() => {
  Object.assign(m, {
    claim: waiting("refund"),
    saved: [{ id: ID }],
    updates: [],
    refund: { cents: 20700, reference: "re_1 re_2 re_3" },
    grants: [],
    admin: { clerkId: "user_admin" },
    userId: "user_student",
    impersonating: false,
    sent: { ok: true },
  });
});

describe("an admin decides a Pro claim", () => {
  it("refunds through Stripe, then saves the amount and the refund ids", async () => {
    expect(await store.decideClaim(PAID, "user_admin", NOW)).toEqual({ ok: true });
    expect(m.updates[0]).toMatchObject({
      status: "paid",
      amount_cents: 20700,
      reference: "re_1 re_2 re_3",
      decided_by: "user_admin",
    });
    expect(m.grants).toEqual([]);
  });

  it("changes nothing when Stripe fails", async () => {
    m.refund = new Error("card network down");
    const r = await store.decideClaim(PAID, "user_admin", NOW);
    expect(r.ok).toBe(false);
    expect(m.updates).toEqual([]);
  });

  it("asks for the amount by hand when Stripe has no payment to refund", async () => {
    m.refund = null;
    const r = await store.decideClaim(PAID, "user_admin", NOW);
    expect(r).toMatchObject({ ok: false });
    expect(r.error).toMatch(/by hand/);
    expect(m.updates).toEqual([]);
  });

  it("sends nothing when the press carries no confirmed amount, or Stripe now says another", async () => {
    expect((await store.decideClaim({ id: ID, decision: "paid" }, "user_admin", NOW)).ok).toBe(
      false
    );
    const r = await store.decideClaim(
      { id: ID, decision: "paid", confirmed: 138 },
      "user_admin",
      NOW
    );
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/different amount/);
    expect(m.updates).toEqual([]);
  });

  it("records a refund made by hand as typed", async () => {
    await store.decideClaim(
      { id: ID, decision: "paid", amount: 69, reference: "re_hand" },
      "user_admin",
      NOW
    );
    expect(m.updates[0]).toMatchObject({ amount_cents: 6900, reference: "re_hand" });
  });

  it("says so when the refund went through and the save did not", async () => {
    m.saved = [];
    const r = await store.decideClaim(PAID, "user_admin", NOW);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/refund went through/);
  });

  it("adds the free months of Pro, and moves no money", async () => {
    m.claim = waiting("pro-months");
    expect((await store.decideClaim({ id: ID, decision: "paid" }, "user_admin", NOW)).ok).toBe(
      true
    );
    expect(m.updates[0]).not.toHaveProperty("amount_cents");
    expect(m.grants[0]).toMatchObject({
      userId: "user_student",
      planId: "pro",
      sourceRef: `pro-guarantee:${ID}`,
    });
  });

  it("refuses with the reason, and moves no money", async () => {
    await store.decideClaim(
      { id: ID, decision: "refused", reason: "The final report is not yours." },
      "user_admin",
      NOW
    );
    expect(m.updates[0]).toMatchObject({
      status: "refused",
      reason: "The final report is not yours.",
    });
    expect(m.updates[0]).not.toHaveProperty("amount_cents");
  });

  it("will not decide a claim twice, or one that is not there", async () => {
    m.claim = { ...waiting("refund"), status: "paid" };
    expect((await store.decideClaim({ id: ID, decision: "paid" }, "a", NOW)).ok).toBe(false);
    m.claim = null;
    expect((await store.decideClaim({ id: ID, decision: "paid" }, "a", NOW)).ok).toBe(false);
    expect(m.updates).toEqual([]);
  });
});

describe("the two server actions", () => {
  it("lets only an admin decide", async () => {
    m.admin = null;
    expect(await actionDecideProClaim({ id: ID, decision: "paid" })).toEqual({
      ok: false,
      error: "Admins only.",
    });
    expect(m.updates).toEqual([]);
  });

  it("refuses a refusal with no reason, and anything misshapen", async () => {
    expect((await actionDecideProClaim({ id: ID, decision: "refused", reason: "" })).ok).toBe(
      false
    );
    expect((await actionDecideProClaim({ id: "nope", decision: "paid" })).ok).toBe(false);
    expect((await actionDecideProClaim({ id: ID, decision: "paid", amount: 9999 })).ok).toBe(false);
    expect((await actionDecideProClaim({ id: ID, decision: "paid", extra: 1 })).ok).toBe(false);
    expect(m.updates).toEqual([]);
  });

  it("will not send a claim for a signed-out visitor, or for an admin viewing a student", async () => {
    const input = { reportId: ID, remedy: "refund" };
    const send = vi.spyOn(store, "sendClaim");
    m.userId = null;
    expect((await actionSendProClaim(input)).ok).toBe(false);
    m.userId = "user_admin";
    m.impersonating = true;
    expect((await actionSendProClaim(input)).ok).toBe(false);
    expect((await actionSendProClaim({ reportId: "x", remedy: "cash" })).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });
});
