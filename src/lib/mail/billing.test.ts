import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mail } from "./mail";

const t = vi.hoisted(() => ({
  on: new Map<string, Date>(),
  post: vi.fn(async (_: { id: string; about: string; to: string | null; mail: unknown }) => true),
  rows: {} as Record<string, unknown>,
  plan: "free",
  payer: null as { email: string; manageUrl: string } | null,
  paid: 1,
  /** Who paid for the student's newest purchase. */
  bought: {} as Record<string, string>,
}));
vi.mock("server-only", () => ({}));
vi.mock("./post", () => ({ mailsOn: async () => t.on, post: t.post }));
vi.mock("@/lib/school/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return { untypedAdmin: () => fakeSupabase((op) => ({ data: t.rows[op.table] ?? null })).client };
});
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    invoices: { list: async () => ({ data: Array(t.paid).fill({}) }) },
    checkout: { sessions: { retrieve: async () => ({ metadata: t.bought }) } },
  },
}));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => t.payer }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: t.plan }) }));

import {
  installmentComing,
  installmentDeclined,
  planEnded,
  refunded,
  renewalDeclined,
} from "./billing";
import { drawMail } from "./mail";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";

const FRIDAY = Date.UTC(2027, 0, 8, 18) / 1000;
const invoice = (x: Partial<Stripe.Invoice> = {}) =>
  ({
    id: "in_1",
    amount_due: 30_000,
    next_payment_attempt: FRIDAY,
    billing_reason: "subscription_cycle",
    hosted_invoice_url: "https://invoice.stripe.com/i/1",
    ...x,
  }) as Stripe.Invoice;
const parentBuyer = { name: "D", email: "dana@example.com", phone: null, role: "parent" };
const plan = { userId: "clerk_1", reservationId: null };
const sent = () => t.post.mock.calls.map(([p]) => ({ ...p, text: drawMail(p.mail as Mail).text }));

beforeEach(() => {
  t.post.mockClear();
  t.on = new Map(
    [
      "parent/card-failed",
      "student/card-failed",
      "student/plan-ended",
      "parent/payment-coming",
      "parent/refunded",
      "tutor/tutor-card-failed",
      "tutor/tutor-plan-ended",
    ].map((id) => [id, new Date()])
  );
  t.rows = {
    users: { id: "u1", clerk_id: "clerk_1", email: "maya@example.com", first_name: "Maya" },
    subscriptions: { user_id: "clerk_1", plan_id: "pro", stripe_customer_id: "cus_1" },
  };
  t.plan = "free";
  t.payer = null;
  t.paid = 1;
});

describe("a declined card", () => {
  it("tells the cohort's payer when it is tried again, with a page that takes a new card", async () => {
    await installmentDeclined(invoice(), plan, parentBuyer, "January 8");
    const [m] = sent();
    expect(m).toMatchObject({ id: "parent/card-failed", to: "dana@example.com" });
    expect(m.text).toContain("Nothing changes for Maya. We'll try again on January 8.");
    expect(m.text).toContain("https://invoice.stripe.com/i/1");
  });
  it("says the plan is paused after the last try, as its own email", async () => {
    await installmentDeclined(invoice(), plan, parentBuyer, null);
    expect(sent()[0]).toMatchObject({ about: "invoice:in_1:paused" });
    expect(sent()[0].text).toContain("paused until it's paid");
  });
  it("writes about Pro to whoever pays for it", async () => {
    await renewalDeclined(invoice(), "sub_1");
    expect(sent()[0]).toMatchObject({ id: "student/card-failed", to: "maya@example.com" });
    // Pro is off from the first decline, though the card is tried again
    expect(sent()[0].text).toMatch(/paused until it's paid[^]*try again on January 8/);
    t.post.mockClear();
    t.payer = { email: "dana@example.com", manageUrl: "https://x.y/manage" };
    await renewalDeclined(invoice(), "sub_1");
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ id: "parent/card-failed", to: "dana@example.com" });
    expect(sent()[0].text).toMatch(/paused until it's paid[^]*try again on January 8/);
    expect(sent()[0].text).not.toContain("Nothing changes");
  });
  it("tells an outside tutor the day their plan stops, or that it has", async () => {
    t.rows.subscriptions = { user_id: "clerk_1", plan_id: "tutor-affiliate" };
    const due = Date.UTC(2027, 0, 5, 18);
    vi.useFakeTimers({ toFake: ["Date"], now: due + 3_600_000 });
    await renewalDeclined(invoice({ created: due / 1000 }), "sub_1");
    expect(sent()[0]).toMatchObject({ id: "tutor/tutor-card-failed", to: "maya@example.com" });
    expect(sent()[0].text).toContain("Everything still works until January 8.");
    t.post.mockClear();
    vi.setSystemTime(due + 4 * 86_400_000);
    await renewalDeclined(invoice({ created: due / 1000 }), "sub_1");
    vi.useRealTimers();
    expect(sent()[0].text).toContain("Your plan is paused");
    expect(sent()[0].text).not.toContain("still works");
  });
  it("says nothing of a first payment, or of the last try", async () => {
    await renewalDeclined(invoice({ billing_reason: "subscription_create" }), "sub_1");
    await renewalDeclined(invoice({ next_payment_attempt: null }), "sub_1");
    expect(t.post).not.toHaveBeenCalled();
  });
});

describe("a plan that ended", () => {
  it("tells the student their work is kept", async () => {
    await planEnded({ user_id: "clerk_1", plan_id: "pro" }, "sub_1");
    expect(sent()[0]).toMatchObject({ id: "student/plan-ended", about: "sub:sub_1" });
  });
  it("says nothing when the Cohort or Private took its place", async () => {
    t.plan = "cohort";
    await planEnded({ user_id: "clerk_1", plan_id: "pro" }, "sub_1");
    expect(t.post).not.toHaveBeenCalled();
  });
  it("tells a parent whose plan the student's own purchase ended, and not one who bought it", async () => {
    t.on.set("parent/plan-ended", new Date());
    t.plan = "private-10";
    t.payer = { email: "dana@example.com", manageUrl: "https://x.y/manage" };
    t.rows.plan_grants = { source_ref: "cs_test_1" };
    t.bought = { userId: "clerk_1", buyerId: "clerk_parent" };
    await planEnded({ user_id: "clerk_1", plan_id: "pro" }, "sub_1");
    expect(t.post).not.toHaveBeenCalled();
    t.bought = { userId: "clerk_1" };
    await planEnded({ user_id: "clerk_1", plan_id: "pro" }, "sub_1");
    expect(sent()).toHaveLength(1);
    expect(sent()[0]).toMatchObject({ id: "parent/plan-ended", to: "dana@example.com" });
    expect(sent()[0].text).toContain("Maya bought Private 10, which includes everything in Pro");
  });
});

describe("the other payment emails", () => {
  it("counts the installments still to come", async () => {
    t.paid = MARCH_PROGRAM.installments.count - 1;
    await installmentComing(invoice(), plan, parentBuyer, "sub_1");
    expect(sent()[0].text).toContain("This is the last one");
  });
  it("gives a refund's own amount, not the running total", async () => {
    const charge = { id: "ch_1", amount_refunded: 50_000 } as Stripe.Charge;
    await refunded(charge, 20_000, "the Cohort", parentBuyer);
    expect(sent()[0].text).toContain("$300");
  });
  it("does nothing at all while they are off", async () => {
    t.on = new Map();
    await renewalDeclined(invoice(), "sub_1");
    await planEnded({ user_id: "clerk_1", plan_id: "pro" }, "sub_1");
    expect(t.post).not.toHaveBeenCalled();
  });
});
