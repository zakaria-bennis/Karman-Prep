// decideClaim and the two server actions: who may act, what is refused, and that an approved claim adds
// the free Pro.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  claim: null as Record<string, unknown> | null,
  saved: [{ id: "c" }] as { id: string }[],
  updates: [] as Record<string, unknown>[],
  grants: [] as Record<string, unknown>[],
  plan: [] as { kind: string; planId: string; endsAt: string }[] | "down",
  mail: [] as { to: string; text: string }[] | "down",
  admin: null as { clerkId: string } | null,
  userId: null as string | null,
  impersonating: false,
  sent: { ok: true } as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q = {
        update: (v: Record<string, unknown>) => {
          m.updates.push(v);
          return q;
        },
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({
          data: table === "users" ? { email: "maya@example.com", first_name: "Maya" } : m.claim,
        }),
        then: (ok: (v: unknown) => unknown) => ok({ data: m.saved, error: null }),
      };
      return q;
    },
  }),
}));
vi.mock("@/lib/plans", () => ({
  getPlan: async () => {
    if (m.plan === "down") throw new Error("down");
    return { planId: "pro", sources: m.plan };
  },
  grantPlan: async (g: Record<string, unknown>) => void m.grants.push(g),
}));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://karman.test" }));
vi.mock("@/lib/mail/send", () => ({
  sendMail: async (to: string, mail: Mail) => {
    if (m.mail === "down") throw new Error("down");
    m.mail.push({ to, text: JSON.stringify(mail) });
    return true;
  },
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
import type { Mail } from "@/lib/mail/mail";

const ID = "00000000-0000-4000-8000-0000000000c1";
const waiting = {
  id: ID,
  status: "submitted",
  student_clerk_id: "user_student",
  pro_guarantees: { start_day: "2026-12-28" },
};
/** Their days began before the rules changed (offer.ts PRO_GUARANTEE_EARLIER). */
const earlier = { ...waiting, pro_guarantees: { start_day: "2026-12-27" } };
const NOW = new Date("2026-12-19T18:00:00Z");
const PAID = { id: ID, decision: "paid" } as const;

beforeEach(() => {
  Object.assign(m, {
    claim: waiting,
    saved: [{ id: ID }],
    updates: [],
    grants: [],
    plan: [],
    mail: [],
    admin: { clerkId: "user_admin" },
    userId: "user_student",
    impersonating: false,
    sent: { ok: true },
  });
});

describe("an admin decides a Pro claim", () => {
  it("starts the free month when the Pro they paid for ends", async () => {
    m.plan = [{ kind: "subscription", planId: "pro", endsAt: "2027-06-01T15:00:00.000Z" }];
    expect(await store.decideClaim(PAID, "user_admin", NOW)).toEqual({ ok: true });
    expect(m.grants[0]).toMatchObject({
      startsAt: "2027-06-01T15:00:00.000Z",
      expiresAt: "2027-07-02T12:00:00.000Z",
    });
  });

  it("decides nothing when their plan cannot be read", async () => {
    m.plan = "down";
    expect((await store.decideClaim(PAID, "user_admin", NOW)).ok).toBe(false);
    expect(m.updates).toEqual([]);
    expect(m.grants).toEqual([]);
  });

  it("with no Pro running, adds one free month from today, and moves no money", async () => {
    expect(await store.decideClaim(PAID, "user_admin", NOW)).toEqual({ ok: true });
    expect(m.updates[0]).toMatchObject({ status: "paid", decided_by: "user_admin" });
    expect(m.updates[0]).not.toHaveProperty("amount_cents");
    expect(m.grants).toEqual([
      expect.objectContaining({
        userId: "user_student",
        planId: "pro",
        sourceRef: `pro-guarantee:${ID}`,
        startsAt: "2026-12-19T18:00:00.000Z",
        expiresAt: "2027-01-19T12:00:00.000Z",
      }),
    ]);
  });

  it("keeps an earlier starter on the earlier rules: they choose, and it must be said", async () => {
    m.claim = earlier;
    expect((await store.decideClaim(PAID, "user_admin", NOW)).ok).toBe(false);
    expect(m.updates).toEqual([]);
    // three months, not one
    expect(await store.decideClaim({ ...PAID, remedy: "pro-months" }, "a", NOW)).toEqual({
      ok: true,
    });
    expect(m.grants[0]).toMatchObject({ expiresAt: "2027-03-22T12:00:00.000Z" });
    // money back: recorded, and refunded by hand in Stripe
    m.grants = [];
    expect(await store.decideClaim({ ...PAID, remedy: "refund" }, "a", NOW)).toEqual({ ok: true });
    expect(m.updates.at(-1)).toMatchObject({ status: "paid", remedy: "refund" });
    expect(m.grants).toEqual([]);
  });

  it("gives no money back to a student from today's rules, and decides nothing it cannot read", async () => {
    expect((await store.decideClaim({ ...PAID, remedy: "refund" }, "a", NOW)).ok).toBe(false);
    m.claim = { ...waiting, pro_guarantees: null };
    expect((await store.decideClaim(PAID, "a", NOW)).ok).toBe(false);
    expect(m.updates).toEqual([]);
  });

  it("adds nothing when the approval was not saved", async () => {
    m.saved = [];
    expect((await store.decideClaim(PAID, "user_admin", NOW)).ok).toBe(false);
    expect(m.grants).toEqual([]);
  });

  it("refuses with the reason, and adds nothing", async () => {
    await store.decideClaim(
      { id: ID, decision: "refused", reason: "The final report is not yours." },
      "user_admin",
      NOW
    );
    expect(m.updates[0]).toMatchObject({
      status: "refused",
      reason: "The final report is not yours.",
    });
    expect(m.grants).toEqual([]);
  });

  it("emails the student the answer: what it brings, or the reason", async () => {
    await store.decideClaim(PAID, "a", NOW);
    await store.decideClaim(
      { id: ID, decision: "refused", reason: "The report is not yours." },
      "a",
      NOW
    );
    const mail = m.mail as { to: string; text: string }[];
    expect(mail.map((x) => x.to)).toEqual(["maya@example.com", "maya@example.com"]);
    expect(mail[0].text).toContain("one free month of Pro on us, from December 19, 2026");
    expect(mail[1].text).toContain("The report is not yours.");
    // nothing goes out for a decision that was not saved
    m.saved = [];
    await store.decideClaim(PAID, "a", NOW);
    expect(m.mail).toHaveLength(2);
  });

  it("keeps the decision when the email fails, and says so", async () => {
    m.mail = "down";
    expect(await store.decideClaim(PAID, "a", NOW)).toEqual({ ok: true, untold: true });
    expect(m.grants).toHaveLength(1);
  });

  it("will not decide a claim twice, or one that is not there", async () => {
    m.claim = { ...waiting, status: "paid" };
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
    const input = { reportId: ID };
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
