// Who hears of a renewing plan's failed payment, its late one and its cancel (renewals.ts, mail/plan-told.ts), and
// of the notice before a longer Pro renews (renewal-notice.ts).
import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { drawMail, type Mail } from "@/lib/mail/mail";
import { alertKind } from "@/lib/admin/portal/today";
import { stillToDo, type PaymentAlert } from "@/lib/admin/portal/payment-alerts";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  payer: null as { email: string; manageUrl: string } | null,
  post: vi.fn(async (_: { id: string; to: string | null; about: string; mail: unknown }) => true),
  alert: vi.fn(async (_k: string, _t: string, _x: { subject: string; lines: string[] }) => {}),
  next: {} as Record<string, string>,
  off: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/mail/post", () => ({
  mailsOn: async () => ({ has: () => !t.off }),
  post: t.post,
}));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => t.payer }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { retrieve: async () => ({ metadata: t.next }) },
    invoices: { createPreview: async () => ({ amount_due: 19900 }) },
  },
}));
vi.mock("./stripe-events", () => ({
  parentOf: async () => t.payer?.email ?? null,
  planLabel: () => "Pro, 3 months",
}));
vi.mock("./alerts", () => ({
  alertOnce: t.alert,
  buyerOf: async () => ({
    name: "Maya Lee",
    email: "maya@example.com",
    phone: null,
    role: "student",
  }),
}));

import { disputeTold, refundTold } from "@/lib/mail/plan-told";
import { sendRenewalNotices } from "./renewal-notice";
import { onProCanceled, onRenewalInvoice } from "./renewals";

const FRIDAY = Date.UTC(2027, 0, 8, 18) / 1000;
const invoice = (x: object = {}) =>
  ({
    id: "in_1",
    amount_due: 19_900,
    amount_paid: 19_900,
    attempt_count: 1,
    next_payment_attempt: FRIDAY,
    billing_reason: "subscription_cycle",
    hosted_invoice_url: null,
    ...x,
  }) as unknown as Stripe.Invoice;
const mails = () => t.post.mock.calls.map(([p]) => ({ ...p, text: drawMail(p.mail as Mail).text }));
const ids = () => t.post.mock.calls.map(([p]) => `${p.id} ${p.to}`).sort();
const person = (id: string, first: string, role = "student") => ({
  id,
  clerk_id: `c_${id}`,
  first_name: first,
  last_name: "Lee",
  email: `${first.toLowerCase()}@example.com`,
  role,
});

beforeEach(() => {
  t.post.mockClear();
  t.alert.mockClear();
  t.payer = null;
  t.next = {};
  t.off = false;
  t.tables = {
    users: [person("u1", "Maya"), person("u2", "Theo", "tutor"), person("u3", "Okafor", "school")],
    subscriptions: [
      {
        user_id: "c_u1",
        plan_id: "pro",
        billing_term: "quarter",
        status: "active",
        stripe_customer_id: "cus_1",
        stripe_subscription_id: "sub_one1",
        current_period_end: "2027-01-08T18:00:00.000Z",
        cancel_at_period_end: false,
        cancel_at: null,
      },
    ],
    schools: [{ id: "sch1", name: "Lakeside High", contact_name: "P", contact_email: "p@x.org" }],
    school_members: [
      { school_id: "sch1", user_id: "u3", role: "admin" },
      { school_id: "sch1", user_id: "u2", role: "teacher" },
    ],
    tutor_assignments: [{ student_user_id: "u1", tutor_user_id: "u2", ended_at: null }],
    cohort_members: [],
  };
});

describe("a renewing payment that failed", () => {
  it("is told to the founder and waits on Today until it is paid", async () => {
    await onRenewalInvoice(invoice(), "sub_one1", false);
    const [key, kind, text] = t.alert.mock.calls[0]!;
    expect(key).toBe("renewal-failed:in_1:retry");
    expect(text.lines.join(" ")).toContain("try again on January 8");
    expect(alertKind(kind, text.subject, text.lines)).toBe("failed");
    const failed: PaymentAlert = { id: "1", key, type: kind, at: "2027-01-05", ...text };
    const known = {
      renews: new Map([["sub_one1", true]]),
      studentRenews: new Map(),
      payoutsHeld: new Set<string>(),
      cronSecret: true,
    };
    expect(stillToDo([failed], known)).toHaveLength(1);
    expect(stillToDo([failed], { ...known, renews: new Map([["sub_one1", false]]) })).toEqual([]);
    await onRenewalInvoice(invoice({ attempt_count: 2 }), "sub_one1", true);
    const [paidKey, paidKind, paidText] = t.alert.mock.calls[1]!;
    const paid = { id: "2", key: paidKey, type: paidKind, at: "2027-01-06", ...paidText };
    expect(stillToDo([failed, paid], known)).toEqual([]);
  });
  it("names the parent who pays, and whose plan it is", async () => {
    t.payer = { email: "dana@example.com", manageUrl: "https://x.y/m" };
    await onRenewalInvoice(invoice(), "sub_one1", false);
    expect(t.alert.mock.calls[0]![2].subject).toContain("dana@example.com");
    expect(t.alert.mock.calls[0]![2].lines).toContain("It is for Maya Lee.");
  });
  it("of a school is told to its admins too, not its teachers", async () => {
    const parent = { subscription_details: { metadata: { school_id: "sch1" } } };
    await onRenewalInvoice(invoice({ parent }), "sub_school", false);
    expect(ids()).toEqual(["tutor/school-card-failed okafor@example.com"]);
    expect(t.alert.mock.calls[0]![2].subject).toContain("Lakeside High");
  });
  it("is quiet for a first payment, and for one paid at the first try", async () => {
    await onRenewalInvoice(invoice({ billing_reason: "subscription_create" }), "sub_one1", false);
    await onRenewalInvoice(invoice(), "sub_one1", true);
    expect(t.alert).not.toHaveBeenCalled();
  });
});

describe("Pro canceled", () => {
  const sub = (x: object = {}) =>
    ({
      id: "sub_one1",
      status: "active",
      customer: "cus_1",
      metadata: { userId: "c_u1", planId: "pro", term: "quarter" },
      cancel_at_period_end: true,
      cancel_at: null,
      canceled_at: 1_800_000_000,
      cancellation_details: { feedback: "too_expensive", comment: "Sorry" },
      items: { data: [{ current_period_end: FRIDAY, price: { metadata: {} } }] },
      ...x,
    }) as unknown as Stripe.Subscription;
  it("is confirmed to whoever pays, and told to the founder with the reason", async () => {
    await onProCanceled(sub(), { cancel_at_period_end: false });
    expect(mails()[0]).toMatchObject({ id: "student/plan-canceled", to: "maya@example.com" });
    expect(mails()[0]!.text).toContain("It stays on until January 8");
    const [, kind, text] = t.alert.mock.calls[0]!;
    expect(text.lines.join(" ")).toMatch(/costs too much.*Sorry/);
    // it asks nothing of him, so it is no row on Today
    expect(alertKind(kind, text.subject, text.lines)).toBe("note");
  });
  it("is not said when Karman set the end, or nothing about the end changed", async () => {
    await onProCanceled(sub(), { status: "past_due" });
    await onProCanceled(sub({ cancel_at_period_end: false }), { cancel_at_period_end: true });
    await onProCanceled(sub({ metadata: { userId: "c_u1", planId: "pro", term: "year" } }), {
      cancel_at_period_end: false,
    });
    await onProCanceled(
      sub({ metadata: { userId: "c_u1", planId: "pro", term: "month", ends_with_cohort: "cs" } }),
      { cancel_at: null }
    );
    expect(t.post).not.toHaveBeenCalled();
    expect(t.alert).not.toHaveBeenCalled();
  });
});

describe("the notice before a longer Pro renews", () => {
  const now = new Date("2027-01-03T18:00:00Z");
  const row = () => t.tables.subscriptions![0]!;
  it("gives the day and the amount, the new one when the length changes", async () => {
    expect(await sendRenewalNotices(now)).toBe(1);
    expect(mails()[0]!.text).toContain(`$${PRO_PLAN.threeMonths} is taken for the next 3 months`);
    t.post.mockClear();
    t.next = { next_term: "month" };
    await sendRenewalNotices(now);
    expect(mails()[0]!.text).toContain(`$${PRO_PLAN.monthly} is taken for the next month`);
  });
  it("says the 12 months end, and that nothing is charged", async () => {
    Object.assign(row(), { billing_term: "year", cancel_at_period_end: true });
    await sendRenewalNotices(now);
    expect(mails()[0]!.text).toContain("It doesn't renew, so nothing is charged.");
  });
  it("is not for a monthly plan, one set to end, or one further away", async () => {
    row().billing_term = "month";
    expect(await sendRenewalNotices(now)).toBe(0);
    Object.assign(row(), { billing_term: "quarter", cancel_at_period_end: true });
    expect(await sendRenewalNotices(now)).toBe(0);
    row().cancel_at_period_end = false;
    expect(await sendRenewalNotices(new Date("2026-12-30T18:00:00Z"))).toBe(0);
  });
});

const dana = { name: "Dana", email: "dana@example.com", phone: null, role: "parent" };
describe("a plan stopped by the bank or a refund", () => {
  const base = { dispute: "dp_1", what: "Private 20", cents: 249_500, clerkId: "c_u1" };
  it("is told to the payer and the student, each once", async () => {
    await disputeTold({ ...base, back: false, payer: dana });
    expect(ids()).toEqual([
      "parent/plan-paused dana@example.com",
      "student/plan-paused maya@example.com",
    ]);
    t.post.mockClear();
    await disputeTold({ ...base, back: true, payer: { ...dana, email: "maya@example.com" } });
    expect(ids()).toEqual(["student/plan-back maya@example.com"]);
  });
  it("refunded: the student hears when a parent paid, and the tutor always", async () => {
    const refund = { charge: "ch_1", what: "Private 20", cohort: false, clerkId: "c_u1" };
    await refundTold({ ...refund, payer: dana });
    expect(ids()).toEqual([
      "student/plan-closed maya@example.com",
      "tutor/student-refunded theo@example.com",
    ]);
    t.post.mockClear();
    await refundTold({ ...refund, payer: { ...dana, email: "maya@example.com" } });
    expect(ids()).toEqual(["tutor/student-refunded theo@example.com"]);
  });
  it("nobody is written to while the emails are off", async () => {
    t.off = true;
    await disputeTold({ ...base, back: false, payer: dana });
    expect(t.post).not.toHaveBeenCalled();
  });
});
