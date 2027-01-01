import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Every write the handlers make: table, the values, and the filters it was narrowed by. */
const db = vi.hoisted(() => ({
  writes: [] as { table: string; values: Record<string, unknown>; where: string[] }[],
  /** What an update's select() returns: how many rows changed. */
  changed: 1,
  /** When set, the rows an update's select() returns instead. */
  returned: null as Record<string, unknown>[] | null,
  school: {
    id: "school_1",
    free_until: "2027-08-31",
    stripe_subscription_id: "sub_school",
  } as Record<string, unknown> | null,
  cohort: null as Record<string, unknown> | null,
  seat: null as Record<string, unknown> | null,
  /** The student's sessions, and how the last read of them was narrowed. */
  bookings: [] as { scheduled_start: string }[],
  bookingsWhere: [] as string[],
}));
const fakeDb = vi.hoisted(() => () => ({
  from: (table: string) => {
    const where: string[] = [];
    let values: Record<string, unknown> | null = null;
    const q: Record<string, unknown> = {
      update: (v: Record<string, unknown>) => ((values = v), q),
      select: () => q,
      eq: (c: string, v: unknown) => (where.push(`${c}=${v}`), q),
      neq: (c: string, v: unknown) => (where.push(`${c}!=${v}`), q),
      like: (c: string, v: unknown) => (where.push(`${c} like ${v}`), q),
      is: (c: string, v: unknown) => (where.push(`${c} is ${v}`), q),
      not: (c: string, op: string, v: unknown) => (where.push(`${c} not ${op} ${v}`), q),
      gt: (c: string) => (where.push(`${c}>`), q),
      order: () => q,
      limit: () => q,
      in: (c: string, v: unknown[]) => (where.push(`${c} in ${v.join(",")}`), q),
      maybeSingle: async () => ({
        data:
          {
            schools: db.school,
            cohorts: db.cohort,
            seat_reservations: db.seat,
            users: { id: "uuid_1" },
          }[table] ?? null,
        error: null,
      }),
      then: (done: (r: unknown) => unknown) => {
        if (values) db.writes.push({ table, values, where });
        if (table === "bookings") {
          db.bookingsWhere = where;
          return done({ data: db.bookings, error: null });
        }
        return done({
          data: db.returned ?? Array.from({ length: db.changed }, (_, i) => ({ id: i })),
          error: null,
        });
      },
    };
    return q;
  },
}));
const stripe = vi.hoisted(() => ({
  subscriptions: { retrieve: vi.fn(), cancel: vi.fn(async () => ({})) },
  invoices: {
    list: vi.fn(async () => ({ data: [{}, {}] })),
    retrieve: vi.fn(async (_id: string) => ({ status: "open" })),
  },
  paymentIntents: { retrieve: vi.fn() },
  checkout: { sessions: { list: vi.fn(async () => ({ data: [{ id: "cs_deposit" }] })) } },
  invoicePayments: { list: vi.fn() },
  subscriptionSchedules: {
    list: vi.fn(async () => ({ data: [] as unknown[] })),
    cancel: vi.fn(async () => ({})),
  },
}));
const alerts = vi.hoisted(() => ({
  sent: [] as { key: string; subject: string; lines: string[] }[],
}));

vi.mock("@/lib/integrations/stripe/client", () => ({ stripe }));
const ended = vi.hoisted(() => ({
  early: vi.fn(async () => false),
  newest: vi.fn(async () => false),
}));
vi.mock("./installments-ended", () => ({ endedEarly: ended.early, newestFailed: ended.newest }));
const trial = vi.hoisted(() => ({ check: vi.fn(async (sub: unknown) => sub) }));
vi.mock("./one-trial", () => ({ oneTrialPerCard: trial.check }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: fakeDb }));
const mails = vi.hoisted(() => ({
  installmentDeclined: vi.fn(async () => {}),
  installmentComing: vi.fn(async () => {}),
  renewalDeclined: vi.fn(async () => {}),
  refunded: vi.fn(async () => {}),
}));
vi.mock("@/lib/mail/billing", () => mails);
const told = vi.hoisted(() => ({ refund: vi.fn(async (_: Record<string, unknown>) => {}) }));
vi.mock("@/lib/mail/plan-told", () => ({ refundTold: told.refund }));
const renewed = vi.hoisted(() => vi.fn(async (..._: unknown[]) => {}));
vi.mock("./renewals", () => ({ onRenewalInvoice: renewed }));
const parent = vi.hoisted(() => ({ payer: vi.fn(async () => null as { email: string } | null) }));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: parent.payer }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: fakeDb }));
const buyerMail = vi.hoisted(() => vi.fn(async (_input: { props: Record<string, unknown> }) => {}));
vi.mock("./buyer-email", async (real) => ({
  ...(await real<typeof import("./buyer-email")>()),
  emailBuyerBankFailed: buyerMail,
}));
vi.mock("./alerts", () => ({
  alertOnce: async (key: string, _kind: string, t: { subject: string; lines: string[] }) => {
    alerts.sent.push({ key, ...t });
  },
  buyerOf: async (userId: string | null, phone: string | null) => ({
    name: userId ? "Pat Lee" : null,
    email: userId ? "pat@example.com" : null,
    phone,
    role: userId ? "parent" : null,
  }),
}));

import {
  alertCheckoutSale,
  onBankPaymentFailed,
  onInstallmentInvoice,
  onRefund,
  onSchoolSubscription,
  planLabel,
} from "./stripe-events";
import type Stripe from "stripe";

const as = <T>(x: unknown) => x as T;

/** The installment plan's subscription, made by the schedule the deposit started. */
const installmentSub = {
  id: "sub_inst",
  metadata: {},
  schedule: { metadata: { planId: "cohort", userId: "user_1", checkout_session: "cs_deposit" } },
};
const invoice = (over: Record<string, unknown> = {}) =>
  as<Stripe.Invoice>({
    id: "in_1",
    amount_paid: 30000,
    amount_due: 30000,
    attempt_count: 1,
    next_payment_attempt: null,
    customer_phone: null,
    parent: { subscription_details: { subscription: "sub_inst", metadata: {} } },
    ...over,
  });

beforeEach(() => {
  vi.clearAllMocks();
  db.writes = [];
  db.changed = 1;
  db.returned = null;
  db.bookings = [];
  alerts.sent = [];
  stripe.subscriptions.retrieve.mockResolvedValue(installmentSub);
});

describe("a sale", () => {
  it("alerts once per checkout, and asks for a call on a private package", async () => {
    await alertCheckoutSale(
      as<Stripe.Checkout.Session>({
        id: "cs_pack",
        payment_status: "paid",
        amount_total: 249500,
        customer_details: { phone: "+15125550142" },
        metadata: { userId: "user_1", planId: "private-20" },
      })
    );
    expect(alerts.sent).toHaveLength(1);
    expect(alerts.sent[0].key).toBe("sale:cs_pack");
    expect(alerts.sent[0].subject).toBe("SALE: Private 20, $2,495, Pat Lee");
    expect(alerts.sent[0].lines).toContain("Next: assign their tutor in Admin, under Private.");
  });

  it("says free days began, never that money is in, until something was charged", async () => {
    const plan = as<Stripe.Checkout.Session>({
      id: "cs_free",
      payment_status: "no_payment_required",
      amount_total: 0,
      subscription: "sub_free",
      metadata: { userId: "user_1", planId: "pro", term: "month" },
    });
    const ends = Date.parse("2027-01-15T18:00:00Z") / 1000;
    stripe.subscriptions.retrieve.mockResolvedValue({ status: "trialing", trial_end: ends });
    await alertCheckoutSale(plan);
    expect(alerts.sent[0].subject).toBe("FREE DAYS: Pro, monthly, Pat Lee");
    expect(alerts.sent[0].lines[1]).toContain("Nothing has been paid yet.");
    expect(alerts.sent[0].lines[1]).toContain("January 15");
    // a card that had its free days before is charged at once
    trial.check.mockResolvedValueOnce({ status: "active", latest_invoice: { amount_paid: 9900 } });
    await alertCheckoutSale(as({ ...plan, id: "cs_free2" }));
    expect(alerts.sent[1].subject).toBe("SALE: Pro, monthly, $99, Pat Lee");
  });

  it("says nothing of an unpaid checkout or the tutor plan", async () => {
    const base = { id: "cs_x", amount_total: 100, metadata: { userId: "user_1", planId: "pro" } };
    await alertCheckoutSale(as({ ...base, payment_status: "unpaid" }));
    await alertCheckoutSale(
      as({ ...base, payment_status: "paid", metadata: { userId: "u", planId: "tutor-affiliate" } })
    );
    expect(alerts.sent).toHaveLength(0);
  });

  describe("a Cohort seat paid from a bank", () => {
    const seat = (over: Record<string, unknown> = {}) =>
      as<Stripe.Checkout.Session>({
        id: "cs_seat",
        payment_status: "paid",
        amount_total: 99500,
        customer_details: { phone: null },
        metadata: { userId: "user_1", planId: "cohort", cohort_id: "cohort_1" },
        ...over,
      });
    const LATE = "Late: landed on or after the SAT date.";
    afterEach(() => {
      vi.useRealTimers();
      db.cohort = null;
    });

    it("says it is late when the money lands once the SAT day has begun in Central", async () => {
      db.cohort = { sat_date: "2027-03-13" };
      vi.useFakeTimers({ now: new Date("2027-03-13T06:30:00Z"), toFake: ["Date"] }); // 00:30 CST
      await alertCheckoutSale(seat(), true);
      expect(alerts.sent[0].lines).toContain(LATE);
    });

    it("judges by when the money landed, not by when the alert runs", async () => {
      db.cohort = { sat_date: "2027-03-13" };
      // the alert runs on the SAT day (a retried webhook), but the money landed the evening before
      vi.useFakeTimers({ now: new Date("2027-03-13T18:00:00Z"), toFake: ["Date"] });
      const evening = Date.parse("2027-03-13T05:30:00Z") / 1000; // 23:30 CST
      await alertCheckoutSale(seat({ id: "a" }), true, evening);
      // and the other way: landed at 00:30 on the SAT day, the alert run the day before cannot be
      vi.setSystemTime(new Date("2027-03-14T12:00:00Z"));
      const sat = Date.parse("2027-03-13T06:30:00Z") / 1000; // 00:30 CST
      await alertCheckoutSale(seat({ id: "b" }), true, sat);
      expect(alerts.sent[0].lines).not.toContain(LATE);
      expect(alerts.sent[1].lines).toContain(LATE);
    });

    it("says nothing of lateness the evening before, by card, or with no SAT on the class", async () => {
      db.cohort = { sat_date: "2027-03-13" };
      vi.useFakeTimers({ now: new Date("2027-03-13T05:30:00Z"), toFake: ["Date"] }); // 23:30 CST
      await alertCheckoutSale(seat({ id: "a" }), true);
      vi.setSystemTime(new Date("2027-03-14T12:00:00Z"));
      await alertCheckoutSale(seat({ id: "b" }), false);
      db.cohort = { sat_date: null };
      await alertCheckoutSale(seat({ id: "c" }), true);
      expect(alerts.sent).toHaveLength(3);
      for (const a of alerts.sent) expect(a.lines).not.toContain(LATE);
    });
  });

  it("names plans the way the founder reads them", () => {
    expect(planLabel("pro", "quarter")).toBe("Pro, every 3 months");
    expect(planLabel("pro", "year")).toBe("Pro, for 12 months");
    expect(planLabel("pro", "month")).toBe("Pro, monthly");
    expect(planLabel("cohort", "installments")).toContain("deposit");
  });
});

describe("a cohort installment", () => {
  it("waits on a failure Stripe will retry, and changes nothing", async () => {
    await onInstallmentInvoice(invoice({ next_payment_attempt: 1_800_000_000 }), false);
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent[0].subject).toContain("Cohort installment failed");
  });

  it("pauses the Cohort plan once Stripe has stopped trying, deleting nothing", async () => {
    await onInstallmentInvoice(invoice(), false);
    expect(db.writes[0]).toMatchObject({ table: "plan_grants" });
    expect(db.writes[0].values.revoked_at).toEqual(expect.any(String));
    expect(db.writes[0].where).toEqual(
      expect.arrayContaining(["source_ref=cs_deposit", "plan_id=cohort", "revoked_at is null"])
    );
    expect(alerts.sent[0].subject).toBe("Cohort PAUSED: installment not paid, Pat Lee");
  });

  it("resumes it when the installment is paid, and counts the payment", async () => {
    await onInstallmentInvoice(invoice(), true);
    expect(db.writes[0].values).toEqual({ revoked_at: null });
    expect(alerts.sent[0].subject).toBe("Cohort installment 2 of 3 paid, $300, Pat Lee");
    expect(alerts.sent[0].lines).toContain(
      "The Cohort plan was paused for this payment. It is back on."
    );
  });

  it("a late 'paid' for an older installment never turns a plan canceled early back on", async () => {
    ended.early.mockResolvedValueOnce(true);
    await onInstallmentInvoice(invoice(), true);
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent[0].lines).not.toContain(
      "The Cohort plan was paused for this payment. It is back on."
    );
  });

  it("a late 'paid' never turns the plan back on while a newer installment has failed for good", async () => {
    ended.newest.mockResolvedValueOnce(true);
    await onInstallmentInvoice(invoice(), true);
    expect(db.writes).toHaveLength(0);
  });

  it("a 'failed' that arrives after the payment went through pauses nothing and tells nobody", async () => {
    stripe.invoices.retrieve.mockResolvedValueOnce({ status: "paid" });
    await onInstallmentInvoice(invoice(), false);
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent).toHaveLength(0);
    expect(mails.installmentDeclined).not.toHaveBeenCalled();
  });

  it("hands an invoice that is not an installment to the renewing plans", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_pro",
      metadata: { planId: "pro" },
      schedule: null,
    });
    await onInstallmentInvoice(invoice(), false);
    expect(renewed).toHaveBeenCalledWith(invoice(), expect.any(String), false);
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent).toHaveLength(0);
  });
});

describe("a refund", () => {
  const charge = (amount: number, refunded: number) =>
    as<Stripe.Charge>({
      id: "ch_1",
      payment_intent: "pi_1",
      customer: "cus_1",
      amount,
      amount_refunded: refunded,
      billing_details: { phone: null },
    });

  it("takes a fully refunded package back, by the checkout that sold it", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { userId: "user_1", planId: "private-10" },
    });
    await onRefund(charge(149500, 149500));
    const grant = db.writes.find((w) => w.table === "plan_grants");
    expect(grant?.where).toEqual(
      expect.arrayContaining(["source_ref=cs_deposit", "revoked_at is null"])
    );
    expect(alerts.sent[0].lines[1]).toBe("That is the whole payment, so the plan was taken back.");
    expect(told.refund).toHaveBeenCalledWith(
      expect.objectContaining({ clerkId: "user_1", cohort: false })
    );
  });

  it("a package taken back: the alert lists the sessions still booked, and cancels none", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { userId: "user_1", planId: "private-10" },
    });
    db.bookings = [
      { scheduled_start: "2027-01-05T22:00:00Z" },
      { scheduled_start: "2027-01-12T22:00:00Z" },
    ];
    await onRefund(charge(149500, 149500));
    const { lines } = alerts.sent[0];
    expect(lines).toContain("Tuesday, January 5 at 4:00 PM CST");
    expect(lines).toContain("Tuesday, January 12 at 4:00 PM CST");
    expect(lines.join("\n")).toContain("still booked. Nothing was canceled.");
    expect(db.bookingsWhere).toEqual([
      "student_id=uuid_1",
      "plan_tier=private",
      "status=scheduled",
      "scheduled_start>",
    ]);
    expect(db.writes.some((w) => w.table === "bookings")).toBe(false);
    // a partial refund keeps the package, so its sessions are not in question
    alerts.sent.length = 0;
    await onRefund(charge(149500, 74750));
    expect(alerts.sent[0].lines.join("\n")).not.toContain("still booked");
  });

  // review, 2026-12-17: refunded extra hours used to keep counting as unused
  it("extra hours: keeps how much came back, so only the hours still paid for count", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { userId: "user_1", kind: "private_hours", hours: "2" },
    });
    db.returned = [{ hours: 2, amount_cents: 29900 }];
    await onRefund(charge(29900, 29900));
    expect(db.writes).toEqual([
      {
        table: "private_hour_purchases",
        values: { refunded_cents: 29900 },
        where: ["stripe_payment_intent_id=pi_1"],
      },
    ]);
    expect(alerts.sent[0].subject).toBe("Refund: Private hours, $299, Pat Lee");
    expect(alerts.sent[0].lines[1]).toBe("0 of 2 hours still count on the account.");
    // in part: the share left
    alerts.sent.length = 0;
    await onRefund(charge(29900, 14950));
    expect(alerts.sent[0].lines[1]).toBe("1 of 2 hours still count on the account.");
    // never taken for a plan: no grant or subscription is touched
    expect(db.writes.every((w) => w.table === "private_hour_purchases")).toBe(true);
    expect(stripe.invoicePayments.list).not.toHaveBeenCalled();
  });

  it("keeps a package on a partial refund", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { userId: "user_1", planId: "private-10" },
    });
    await onRefund(charge(149500, 74750));
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent[0].subject).toBe("Refund: Private 10, $747.50, Pat Lee");
  });

  it("stops the installments still to come when the deposit is refunded", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { reservationId: "r1", planId: "cohort", term: "installments" },
    });
    stripe.subscriptionSchedules.list.mockResolvedValue({
      data: [
        { id: "sub_sched_1", status: "not_started", metadata: { checkout_session: "cs_deposit" } },
      ],
    });
    await onRefund(charge(9500, 9500));
    expect(stripe.subscriptionSchedules.cancel).toHaveBeenCalledWith("sub_sched_1");
    expect(db.writes.map((w) => w.table)).toEqual(["plan_grants", "seat_reservations"]);
  });

  it("a plan let go of its schedule: what it left behind is canceled too", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { reservationId: "r1", planId: "cohort", term: "installments" },
    });
    const metadata = { checkout_session: "cs_deposit" };
    stripe.subscriptionSchedules.list.mockResolvedValue({
      data: [{ id: "s1", status: "released", released_subscription: "sub_left", metadata }],
    });
    stripe.subscriptions.retrieve.mockResolvedValue({ id: "sub_left", status: "active" });
    await onRefund(charge(9500, 9500));
    expect(stripe.subscriptions.cancel).toHaveBeenCalledExactlyOnceWith("sub_left");
    expect(stripe.subscriptionSchedules.cancel).not.toHaveBeenCalled();
    // ended already: there is nothing left to cancel
    stripe.subscriptions.retrieve.mockResolvedValue({ id: "sub_left", status: "canceled" });
    await onRefund(charge(9500, 9500));
    expect(stripe.subscriptions.cancel).toHaveBeenCalledOnce();
  });

  it("a second payment refunded: the alert says nothing was taken back, for nothing was", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({
      metadata: { userId: "user_1", planId: "private-10" },
    });
    db.changed = 0; // no grant and no seat came from this checkout
    db.bookings = [{ scheduled_start: "2027-01-05T22:00:00Z" }];
    await onRefund(charge(149500, 149500));
    const text = alerts.sent[0].lines.join("\n");
    expect(text).toContain("so nothing was taken back");
    expect(text).not.toContain("the plan was taken back");
    expect(text).not.toContain("still booked");
  });

  it("a parent who paid for a student's Pro is the one told of its refund", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({ metadata: {} });
    const metadata = { userId: "user_1", planId: "pro" };
    stripe.invoicePayments.list.mockResolvedValue({
      data: [
        {
          invoice: {
            parent: { subscription_details: { subscription: "sub_pro", metadata } },
          },
        },
      ],
    });
    stripe.subscriptions.retrieve.mockResolvedValue({ id: "sub_pro", status: "active" });
    parent.payer.mockResolvedValueOnce({ email: "dana@example.com" });
    await onRefund(charge(6900, 6900));
    expect(parent.payer).toHaveBeenCalledWith(
      expect.objectContaining({ id: "uuid_1", clerkId: "user_1" }),
      { customerId: "cus_1", subscriptionId: "sub_pro" },
      expect.any(String)
    );
    expect((mails.refunded.mock.calls[0] as unknown[])[3]).toMatchObject({
      email: "dana@example.com",
      role: "parent",
    });
  });

  it("ends Pro on a full refund of its payment", async () => {
    stripe.paymentIntents.retrieve.mockResolvedValue({ metadata: {} });
    stripe.invoicePayments.list.mockResolvedValue({
      data: [
        {
          invoice: {
            parent: {
              subscription_details: {
                subscription: "sub_pro",
                metadata: { userId: "user_1", planId: "pro" },
              },
            },
          },
        },
      ],
    });
    stripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_pro",
      status: "active",
      metadata: {},
      schedule: null,
    });
    await onRefund(charge(6900, 6900));
    expect(stripe.subscriptions.cancel).toHaveBeenCalledWith("sub_pro");
    expect(db.writes[0]).toMatchObject({ table: "subscriptions", values: { status: "canceled" } });
  });
});

describe("a bank payment that failed", () => {
  it("ends the Pro plan it had opened", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue({ id: "sub_bank", status: "active" });
    await onBankPaymentFailed(
      as({
        id: "cs_bank",
        mode: "subscription",
        subscription: "sub_bank",
        amount_total: 19900,
        metadata: { userId: "user_1", planId: "pro", term: "quarter" },
      })
    );
    expect(stripe.subscriptions.cancel).toHaveBeenCalledWith("sub_bank");
    expect(alerts.sent[0].subject).toBe("Bank payment FAILED: Pro, every 3 months, $199, Pat Lee");
    // the buyer is told too, that the plan is paused, with the way back to pay
    expect(buyerMail).toHaveBeenCalledWith(
      expect.objectContaining({
        checkoutSessionId: "cs_bank",
        to: "pat@example.com",
        props: expect.objectContaining({
          what: "Pro",
          amount: "$199",
          paused: "Pro",
          url: expect.stringMatching(/\/checkout\/pay\?s=cs_bank$/),
        }),
      })
    );
  });

  it("sends a seat's parent a link that opens without the account that reserved it", async () => {
    db.seat = {
      parent_name: "Dana Lee",
      parent_email: "dana@example.com",
      parent_phone: null,
      filled_by: "student",
      parent_token: "33333333-3333-4333-8333-333333333333",
    };
    await onBankPaymentFailed(
      as({
        id: "cs_seat",
        mode: "payment",
        amount_total: 99500,
        metadata: { reservationId: "r1", planId: "cohort" },
      })
    );
    db.seat = null;
    expect(buyerMail.mock.calls.at(-1)?.[0]).toMatchObject({
      to: "dana@example.com",
      props: {
        url: expect.stringMatching(/\/reserve\/pay\?id=r1&p=33333333-3333-4333-8333-333333333333$/),
      },
    });
    // the founder's alert never carries the link
    expect(JSON.stringify(alerts.sent)).not.toContain("33333333");
  });

  it("takes nothing back from a package, which was never given", async () => {
    await onBankPaymentFailed(
      as({
        id: "cs_bank2",
        mode: "payment",
        amount_total: 149500,
        metadata: { userId: "user_1", planId: "private-10" },
      })
    );
    expect(db.writes).toHaveLength(0);
    expect(alerts.sent[0].lines[1]).toBe("Nothing had been given yet, so nothing was taken back.");
    expect(buyerMail.mock.calls.at(-1)?.[0]?.props).toMatchObject({
      what: "Private 10",
      paused: null,
    });
  });
});

describe("a school's renewal", () => {
  const made = (status: string, id = "sub_school") =>
    as<Stripe.Subscription>({
      id,
      status,
      metadata: { school_id: "school_1" },
      items: { data: [{ current_period_end: Date.parse("2028-08-31T00:00:00Z") / 1000 }] },
    });

  /** An event, and what Stripe says of the same renewal now (the same, unless told otherwise). */
  const sub = (status: string, now = status, id = "sub_school") => {
    stripe.subscriptions.retrieve.mockResolvedValueOnce(made(now, id));
    return made(status, id);
  };

  it("a late event about a renewal that is paid since changes nothing back", async () => {
    await onSchoolSubscription(sub("canceled", "active"));
    expect(db.writes.find((w) => w.table === "schools")?.values.billing_status).toBe("active");
  });

  it("an earlier renewal that ended never cuts off the one the school has now", async () => {
    expect(await onSchoolSubscription(sub("canceled", "canceled", "sub_before"))).toBe(true);
    expect(db.writes).toEqual([]);
    // a new one, after the last was canceled, is the school's from now on
    await onSchoolSubscription(sub("active", "active", "sub_next"));
    expect(db.writes.find((w) => w.table === "schools")?.values).toMatchObject({
      billing_status: "active",
      stripe_subscription_id: "sub_next",
    });
  });

  it("carries every seat to the end of the paid year", async () => {
    expect(await onSchoolSubscription(sub("active"))).toBe(true);
    const seats = db.writes.find((w) => w.table === "plan_grants");
    expect(seats?.values).toEqual({ expires_at: "2028-08-31T00:00:00.000Z" });
    expect(db.writes.find((w) => w.table === "schools")?.values.billing_status).toBe("active");
  });

  it("ends every seat with the free year once the renewal is cancelled", async () => {
    await onSchoolSubscription(sub("canceled"));
    expect(db.writes.find((w) => w.table === "plan_grants")?.values).toEqual({
      expires_at: "2027-09-01T12:00:00.000Z",
    });
  });

  it("ends them now, never earlier, when the free year is long over", async () => {
    vi.setSystemTime(new Date("2028-10-01T00:00:00.000Z"));
    try {
      await onSchoolSubscription(sub("canceled"));
    } finally {
      vi.useRealTimers();
    }
    expect(db.writes.find((w) => w.table === "plan_grants")?.values).toEqual({
      expires_at: "2028-10-01T00:00:00.000Z",
    });
  });

  it("leaves a student's own subscription to the usual code", async () => {
    expect(await onSchoolSubscription(as({ id: "sub_pro", metadata: { userId: "u" } }))).toBe(
      false
    );
  });
});
