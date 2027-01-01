// The founder cancels a Cohort seat or a Private package in Admin, over a database and a Stripe kept in memory:
// how much goes back, what ends, what stays, and that nothing Stripe sends later undoes or repeats it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { FIRST_COHORT, MARCH_PROGRAM } from "@/lib/marketing/offer";

type Any = Record<string, unknown>;
const h = vi.hoisted(() => ({
  client: null as unknown,
  charges: {} as Record<string, Any>,
  session: {} as Any,
  schedules: [] as Any[],
  invoices: [] as Any[],
  subs: {} as Record<string, Any>,
  refuses: 0,
  cancel: vi.fn(),
  create: vi.fn(),
  voided: [] as string[],
  calls: [] as string[],
  mail: vi.fn(async () => {}),
  /** Runs once, just after the payments are stopped. */
  onStop: null as null | (() => void),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/mail/billing", () => ({
  refunded: h.mail,
  installmentDeclined: h.mail,
  installmentComing: h.mail,
}));
vi.mock("@/lib/mail/plan-told", () => ({ refundTold: h.mail }));
vi.mock("@/lib/integrations/stripe/client", () => {
  const unknown = () => Object.assign(new Error("No such thing"), { statusCode: 404 });
  const intent = (id: string) => ({
    id,
    latest_charge: h.charges[id],
    metadata: { ...(h.session.metadata as Any) },
    payment_method: "pm_1",
  });
  return {
    getCheckoutPrice: async () => ({ id: "price_1" }),
    stripe: {
      checkout: {
        sessions: {
          retrieve: async (id: string) => {
            if (id !== h.session.id) throw unknown();
            return { ...h.session, payment_intent: intent("pi_first") };
          },
          list: async () => ({ data: [{ id: h.session.id }] }),
        },
      },
      paymentIntents: { retrieve: async (id: string) => intent(id) },
      subscriptionSchedules: {
        list: async () => ({ data: h.schedules.map((s) => ({ ...s })) }),
        create: h.create,
        cancel: async (id: string, how: Any) => {
          h.cancel(id, how);
          h.calls.push(`stop ${id}`);
          if (h.refuses > 0) {
            h.refuses--;
            throw new Error("Stripe is down");
          }
          const made = h.schedules.find((s) => s.id === id)!;
          if (made.status === "canceled") throw new Error("already canceled");
          made.status = "canceled";
          h.onStop?.();
          h.onStop = null;
        },
      },
      subscriptions: {
        retrieve: async (id: string) => {
          if (!h.subs[id]) throw unknown();
          return h.subs[id];
        },
        update: async (id: string, patch: Any) =>
          Object.assign(h.subs[id], { ...patch, cancel_at: patch.cancel_at || null }),
      },
      invoices: {
        list: async () => ({ data: h.invoices.map((i) => ({ ...i })) }),
        finalizeInvoice: async (id: string) => {
          h.invoices.find((i) => i.id === id)!.status = "open";
        },
        voidInvoice: async (id: string) => {
          h.invoices.find((i) => i.id === id)!.status = "void";
          h.voided.push(id);
        },
      },
      invoicePayments: {
        list: async ({ invoice }: { invoice: string }) => ({
          data: [{ payment: { payment_intent: `pi_${invoice}` } }],
        }),
      },
    },
  };
});

import { getPlan } from "@/lib/plans";
import { scheduleCohortInstallments } from "@/lib/integrations/stripe/installment-schedule";
import { claimReservation } from "@/lib/reserve/service";
import { salesOf } from "@/lib/admin/money/load";
import { purchaseCharges } from "@/lib/admin/money/ledger";
import { onInstallmentsChange } from "./installments-ended";
import { onInstallmentInvoice, onRefund } from "./stripe-events";
import { seatRefund } from "./seat-refunded";
import { canceledSales, canceledSeat } from "./seat-canceled";
import { backTotal } from "./give-back";
import { CannotCancel, cancelSeat, readSeat } from "./cancel-seat";

const CS = "cs_test_seat1";
const KID = "user_kid";
const KID_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN = { userId: "11111111-1111-4111-8111-111111111111" };
const CLASS = "44444444-4444-4444-8444-444444444444";
const START = FIRST_COHORT.startDate;
/** So many days from the first class day, at noon Central. */
const daysFrom = (n: number) => new Date(Date.parse(`${START}T18:00:00Z`) + n * 864e5);
const PAID_ON = daysFrom(-60).toISOString();
const DEPOSIT = MARCH_PROGRAM.depositAmount * 100;
const FULL = MARCH_PROGRAM.price * 100;
const PART = MARCH_PROGRAM.installments.amount * 100;

let db: ReturnType<typeof memorySupabase>;
const t = (name: string) => (db.tables[name] ??= []);
const charge = (cents: number): Any => ({
  id: `ch_${cents}`,
  amount: cents,
  amount_refunded: 0,
  refunded: false,
  disputed: false,
  customer: "cus_1",
  payment_intent: "pi_first",
});
const grant = () => t("plan_grants").find((g) => g.source_ref === CS);
const plansNow = async () => (await getPlan(KID, undefined, undefined, {})).planIds;
const alerts = () => t("webhook_events").filter((e) => e.source === "billing-alert");

/** A paid Cohort seat, its student in a class. */
function cohort(term: "full" | "installments", opts: { unclaimed?: boolean } = {}) {
  const cents = term === "full" ? FULL : DEPOSIT;
  h.charges.pi_first = charge(cents);
  h.session = {
    id: CS,
    customer: "cus_1",
    payment_status: "paid",
    customer_details: { name: "Dana Reed", email: "dana@example.com" },
    metadata: {
      planId: "cohort",
      term,
      programId: FIRST_COHORT.id,
      ...(opts.unclaimed ? { reservationId: "res1" } : { userId: KID }),
    },
  };
  if (term === "installments")
    h.schedules = [
      {
        id: "sched_1",
        status: "not_started",
        metadata: { checkout_session: CS },
        subscription: null,
      },
    ];
  t("cohort_deposits").push({
    checkout_session_id: CS,
    program_id: FIRST_COHORT.id,
    cohort_id: null,
    start_day: START,
    paid_at: PAID_ON,
    paid_in_full_at: term === "full" ? PAID_ON : null,
    opens_at: null,
    full_month_before: true,
  });
  t("seat_reservations").push({
    id: "res1",
    status: "paid",
    claim_token: "33333333-3333-4333-8333-333333333333",
    parent_clerk_ids: [],
    parent_name: "Dana Reed",
    parent_email: "dana@example.com",
    student_first_name: "Maya",
    program_id: FIRST_COHORT.id,
    payment_option: term,
    paid_at: PAID_ON,
    stripe_customer_id: "cus_1",
    stripe_checkout_session_id: CS,
    clerk_user_id: opts.unclaimed ? null : KID,
  });
  if (opts.unclaimed) return;
  bought("cohort");
  t("cohorts").push({
    id: CLASS,
    name: "May 1200 to 1400",
    tier: "small_group",
    sat_date: FIRST_COHORT.satDate,
  });
  t("cohort_members").push({
    cohort_id: CLASS,
    user_id: KID_ID,
    joined_at: daysFrom(-59).toISOString(),
    left_at: null,
  });
}
function bought(planId: string) {
  t("plan_grants").push({
    id: "grant1",
    user_id: KID,
    plan_id: planId,
    source: "purchase",
    source_ref: CS,
    created_at: PAID_ON,
    starts_at: PAID_ON,
    expires_at: null,
    revoked_at: null,
    sponsor_user_id: null,
  });
}
function privately() {
  h.charges.pi_first = charge(149500);
  h.session = {
    id: CS,
    customer: "cus_1",
    payment_status: "paid",
    customer_details: { name: "Dana Reed", email: "dana@example.com" },
    metadata: { planId: "private-10", userId: KID },
  };
  bought("private-10");
}
const session = (at: Date, status = "scheduled", more: Any = {}) =>
  t("bookings").push({
    student_id: KID_ID,
    plan_tier: "private",
    status,
    scheduled_start: at.toISOString(),
    duration_minutes: 60,
    credit_forfeited: false,
    ...more,
  });

/** The page is read, then its button pressed. */
async function press(why = "They moved away") {
  const seat = (await readSeat(CS))!;
  return cancelSeat(ADMIN, { checkout: CS, why, shownBack: backTotal(seat.payments) });
}
/** He gives money back in Stripe, and its message comes. */
async function refundInStripe(cents: number) {
  const c = h.charges.pi_first;
  c.amount_refunded = cents;
  c.refunded = cents >= (c.amount as number);
  await onRefund({ ...c } as never);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: daysFrom(-50) });
  vi.stubEnv("RESEND_API_KEY", "");
  db = memorySupabase({});
  h.client = db.client;
  t("users").push(
    {
      id: KID_ID,
      clerk_id: KID,
      role: "student",
      first_name: "Maya",
      last_name: "Reed",
      email: "maya@example.com",
    },
    { id: ADMIN.userId, clerk_id: "user_admin", role: "admin", first_name: "Zak" }
  );
  Object.assign(h, { charges: {}, schedules: [], invoices: [], subs: {}, refuses: 0, voided: [] });
  Object.assign(h, { calls: [], onStop: null });
  h.cancel.mockClear();
  h.create.mockReset();
  h.mail.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("how much goes back, and the day it is counted from", () => {
  const opens = (days: number) => new Date(Date.parse(`${START}T12:00:00Z`) + days * 864e5);
  it.each([
    ["the deposit, the day before Pro opens", "installments", -15, 9500, false],
    ["the deposit, the day Pro opens", "installments", -14, 0, true],
    ["paid in full, more than a month before", "full", -40, 99500, false],
    ["paid in full, inside the month", "full", -20, 90000, true],
  ] as const)("%s", async (_, term, days, back, open) => {
    cohort(term);
    vi.setSystemTime(daysFrom(days));
    const seat = (await readSeat(CS))!;
    expect(seat.state).toBe("open");
    expect(seat.proOpen).toBe(open);
    expect(backTotal(seat.payments)).toBe(back);
    if (term === "installments")
      expect(seat.proDay!.slice(0, 10)).toBe(opens(-14).toISOString().slice(0, 10));
  });

  it("Private opens Pro the day it is paid", async () => {
    privately();
    const seat = (await readSeat(CS))!;
    expect(seat).toMatchObject({ state: "open", proOpen: true, proDay: PAID_ON, keptCents: 9500 });
    expect(backTotal(seat.payments)).toBe(140000);
  });

  it("names the family, the class and the payments to come", async () => {
    cohort("installments");
    expect(await readSeat(CS)).toMatchObject({
      student: "Maya Reed",
      family: "Dana Reed",
      className: "May 1200 to 1400",
      toCome: 3,
      keptCents: 0,
    });
  });

  it("the payment taken on the morning of the first class goes back whole", async () => {
    cohort("installments");
    vi.setSystemTime(new Date(`${START}T14:00:00Z`));
    t("sessions").push({
      cohort_id: CLASS,
      status: "scheduled",
      scheduled_start: `${START}T23:00:00Z`,
    });
    h.schedules[0].subscription = "sub_i";
    h.schedules[0].status = "active";
    h.invoices = [{ id: "in_1", status: "paid", amount_paid: PART }];
    h.charges.pi_in_1 = charge(PART);
    expect(await readSeat(CS)).toMatchObject({ state: "open", toCome: 2 });
    expect(await press()).toBe("Canceled. Now give back $300 in Stripe.");
    expect((await canceledSeat(CS))!.payments.map((p) => [p.id, p.back])).toEqual([
      ["pi_first", 0],
      ["pi_in_1", PART],
    ]);
  });
});

describe("canceling", () => {
  it("a deposit seat: the payments stop first, then the seat, the plan and the place end", async () => {
    cohort("installments");
    vi.setSystemTime(daysFrom(-10));
    expect(await plansNow()).toContain("cohort");
    h.onStop = () => {
      expect(grant()!.revoked_at).toBeNull();
      expect(t("cohort_members")[0].left_at).toBeNull();
    };
    expect(await press()).toBe("Canceled. There is nothing to give back.");
    expect(h.onStop).toBeNull();
    expect(h.cancel).toHaveBeenCalledWith("sched_1", { invoice_now: false, prorate: false });
    expect(h.schedules[0].status).toBe("canceled");
    expect(grant()!.revoked_at).toBeTruthy();
    expect(t("seat_reservations")[0].status).toBe("cancelled");
    expect(t("cohort_members").filter((m) => !m.left_at)).toHaveLength(0);
    expect(await plansNow()).not.toContain("cohort");
    expect(h.mail).not.toHaveBeenCalled();
  });

  it("paid in full: $900 to give back, kept on its page and on Today", async () => {
    cohort("full");
    vi.setSystemTime(daysFrom(-20));
    expect(await press("Their plans changed")).toBe("Canceled. Now give back $900 in Stripe.");
    expect(alerts()).toHaveLength(1);
    expect((alerts()[0].raw_payload as { subject: string }).subject).toBe(
      "ACTION: Give back $900, 9-week Cohort canceled, Maya Reed"
    );
    expect((alerts()[0].raw_payload as { lines: string[] }).lines.slice(1)).toEqual([
      "Paid in full: give back $900 of $995. pi_first",
      "maya@example.com",
      "dana@example.com",
    ]);
    // weeks later the amount is still the one from that day
    vi.setSystemTime(daysFrom(5));
    const seat = (await readSeat(CS))!;
    expect(seat.state).toBe("canceled");
    expect(backTotal(seat.payments)).toBe(90000);
    expect(seat.record).toMatchObject({ by: "Zak", why: "Their plans changed" });
    expect(h.cancel).not.toHaveBeenCalled();
  });

  it("a seat no account holds yet: its link opens nothing after", async () => {
    cohort("installments", { unclaimed: true });
    expect(await readSeat(CS)).toMatchObject({ student: "Maya", userId: null, classId: null });
    expect(await press()).toBe("Canceled. Now give back $95 in Stripe.");
    expect(t("seat_reservations")[0].status).toBe("cancelled");
    expect(await claimReservation("33333333-3333-4333-8333-333333333333", KID)).toBe("unpaid");
    expect(grant()).toBeUndefined();
  });

  it("Private, with sessions booked and none held: the package and its Pro end", async () => {
    privately();
    session(daysFrom(-45));
    session(daysFrom(-55), "cancelled");
    expect((await readSeat(CS))!.booked).toBe(1);
    expect(await plansNow()).toContain("private-10");
    expect(await press()).toBe("Canceled. Now give back $1,400 in Stripe.");
    expect(await plansNow()).not.toContain("private-10");
  });

  it("a Pro plan paid for on its own stays, and renews again", async () => {
    cohort("installments");
    const opens = Math.floor(Date.parse(`${START}T06:00:00Z`) / 1000) - 14 * 86400;
    h.subs.sub_pro = {
      id: "sub_pro",
      status: "active",
      created: 1,
      cancel_at: opens,
      items: { data: [] },
      metadata: { ends_with_cohort: CS },
    };
    t("subscriptions").push({
      user_id: KID,
      stripe_subscription_id: "sub_pro",
      plan_id: "pro",
      billing_term: "month",
      status: "active",
      cancel_at: new Date(opens * 1000).toISOString(),
      current_period_end: daysFrom(-25).toISOString(),
    });
    expect((await readSeat(CS))!.ownPro).toBe(true);
    await press();
    expect(await plansNow()).toEqual(expect.arrayContaining(["pro"]));
    expect(await plansNow()).not.toContain("cohort");
    expect(h.subs.sub_pro).toMatchObject({ status: "active", cancel_at: null });
  });

  it("another class the student is in is left alone", async () => {
    cohort("full");
    t("cohorts").push({ id: "old", name: "Old", tier: "small_group", sat_date: "2026-12-05" });
    t("cohort_members").push({
      cohort_id: "old",
      user_id: KID_ID,
      joined_at: "2026-09-01T00:00:00Z",
      left_at: null,
    });
    await press();
    expect(t("cohort_members").map((m) => !!m.left_at)).toEqual([true, false]);
  });

  it("a payment billed and not taken yet is called off", async () => {
    cohort("installments");
    h.schedules[0].subscription = "sub_i";
    h.invoices = [
      { id: "in_2", status: "draft", amount_paid: 0 },
      { id: "in_1", status: "open", amount_paid: 0 },
    ];
    await press();
    expect(h.voided).toEqual(["in_2", "in_1"]);
  });
});

describe("pressed twice, or stopped halfway", () => {
  it("a second press changes nothing", async () => {
    cohort("full");
    await press("First");
    const before = JSON.stringify(db.tables);
    vi.setSystemTime(daysFrom(-49));
    expect(await press("Second")).toBe("It was canceled already. Nothing changed.");
    expect(JSON.stringify(db.tables)).toBe(before);
  });

  it("two tabs at once: one record, one line in the log, one on Today", async () => {
    cohort("installments");
    const said = await Promise.all([press("A"), press("B")]);
    expect(said.every((s) => s.startsWith("Canceled"))).toBe(true);
    expect(t("webhook_events").filter((e) => e.source === "seat-canceled")).toHaveLength(1);
    expect(t("admin_activity")).toHaveLength(1);
    expect(alerts()).toHaveLength(1);
  });

  it("Stripe refuses: nothing changes, and he is told", async () => {
    cohort("installments");
    h.refuses = 2;
    await expect(press()).rejects.toThrow(/the seat was not canceled/);
    expect(db.stats.writes).toEqual([]);
    expect((await readSeat(CS))!.state).toBe("open");
    expect(await press()).toMatch(/^Canceled/);
  });

  it("the database stops in the middle: pressing again finishes it, at the first amount", async () => {
    cohort("full");
    vi.setSystemTime(daysFrom(-32));
    const from = db.client.from;
    (h.client as Any) = {
      ...db.client,
      from: (name: string) => {
        const q = from(name);
        if (name !== "cohort_members") return q;
        return {
          ...q,
          update: () => ({
            eq: () => ({
              eq: () => ({ is: async () => ({ data: null, error: { message: "gone" } }) }),
            }),
          }),
        };
      },
    };
    await expect(press()).rejects.toThrow(/Press it again to finish/);
    h.client = db.client;
    expect(t("admin_activity")).toHaveLength(0);
    // even once the class has begun and the amount would be another
    vi.setSystemTime(daysFrom(3));
    const seat = (await readSeat(CS))!;
    expect(seat.state).toBe("halfway");
    expect(backTotal(seat.payments)).toBe(FULL);
    expect(await press()).toBe("Canceled. Now give back $995 in Stripe.");
    expect(t("cohort_members").filter((m) => !m.left_at)).toHaveLength(0);
    expect((await readSeat(CS))!.state).toBe("canceled");
  });

  it("the amount changed since the page was opened: nothing is done", async () => {
    cohort("full");
    await expect(cancelSeat(ADMIN, { checkout: CS, why: "x", shownBack: 90000 })).rejects.toThrow(
      CannotCancel
    );
    expect(grant()!.revoked_at).toBeNull();
  });
});

describe("when it is not offered", () => {
  const refused = async (why: RegExp) => {
    const seat = (await readSeat(CS))!;
    expect(seat.state).toBe("no");
    expect(seat.why).toMatch(why);
    await expect(press()).rejects.toThrow(why);
    expect(grant()!.revoked_at).toBeNull();
    expect(h.cancel).not.toHaveBeenCalled();
  };
  it("the class has started, by its first session", async () => {
    cohort("installments");
    t("sessions").push({
      cohort_id: CLASS,
      status: "scheduled",
      scheduled_start: `${START}T23:00:00Z`,
    });
    vi.setSystemTime(new Date(`${START}T22:59:00Z`));
    expect((await readSeat(CS))!.state).toBe("open");
    vi.setSystemTime(new Date(`${START}T23:00:00Z`));
    await refused(/Classes have started/);
  });
  it("the class has started, with no session on the calendar", async () => {
    cohort("full");
    vi.setSystemTime(daysFrom(0));
    await refused(/Classes have started/);
  });
  it.each([
    ["held", "completed", -51, {}],
    ["running now", "scheduled", -50, {}],
    ["canceled too late, so the hour is spent", "cancelled", -48, { credit_forfeited: true }],
  ])("a Private session was %s", async (_, status, day, more) => {
    privately();
    session(
      new Date(daysFrom(day).getTime() - (status === "scheduled" ? 60_000 : 0)),
      status,
      more
    );
    await refused(/A session has been used/);
  });
  it("the payment was refunded in full already", async () => {
    cohort("full");
    h.charges.pi_first.refunded = true;
    await refused(/whole payment went back/);
  });
  it("the bank is deciding on the payment", async () => {
    cohort("full");
    t("webhook_events").push({
      source: "dispute-hold",
      external_event_id: `${CS}:dp_1`,
      processed_at: PAID_ON,
    });
    await refused(/bank is deciding/);
  });
  it("a checkout that gave nothing", async () => {
    expect(await readSeat("cs_test_unknown")).toBeNull();
    expect(await readSeat("' or 1=1")).toBeNull();
  });
});

describe("what Stripe sends after", () => {
  it("part of the payment given back: told once, and nothing ends twice or comes back", async () => {
    cohort("full");
    vi.setSystemTime(daysFrom(-20));
    await press();
    const ended = grant()!.revoked_at;
    vi.setSystemTime(daysFrom(-19));
    await refundInStripe(90000);
    await refundInStripe(90000);
    expect(grant()!.revoked_at).toBe(ended);
    const told = alerts().filter((a) => a.event_type === "refund");
    expect(told).toHaveLength(1);
    expect((told[0].raw_payload as { lines: string[] }).lines).toContain(
      "It was already canceled in Admin, so nothing else changed."
    );
  });

  it("the whole deposit given back: the same", async () => {
    cohort("installments");
    await press();
    const before = JSON.stringify([grant(), t("seat_reservations"), t("cohort_members")]);
    vi.setSystemTime(daysFrom(-48));
    await refundInStripe(DEPOSIT);
    expect(JSON.stringify([grant(), t("seat_reservations"), t("cohort_members")])).toBe(before);
    expect(h.cancel).toHaveBeenCalledTimes(1);
  });

  it("the payments' own end, and a payment message that came late, turn nothing on", async () => {
    cohort("installments");
    vi.setSystemTime(daysFrom(-10));
    await press();
    h.subs.sub_i = {
      id: "sub_i",
      status: "canceled",
      metadata: { planId: "cohort", checkout_session: CS, userId: KID },
    };
    expect(await onInstallmentsChange("sub_i")).toBe(true);
    expect(alerts().filter((a) => a.event_type === "installments-ended")).toHaveLength(0);
    await onInstallmentInvoice(
      {
        id: "in_9",
        amount_paid: PART,
        parent: { subscription_details: { subscription: "sub_i" } },
      } as never,
      true
    );
    expect(grant()!.revoked_at).toBeTruthy();
    expect(await plansNow()).not.toContain("cohort");
  });

  it("the deposit's own message comes after: no payment is ever scheduled", async () => {
    cohort("installments");
    h.schedules = [];
    await press();
    expect(
      await scheduleCohortInstallments({ ...h.session, payment_intent: "pi_first" } as never)
    ).toBeNull();
    expect(h.create).not.toHaveBeenCalled();
  });

  it("the seat reads as given back, not as paused, though the payment was not refunded whole", async () => {
    cohort("full");
    expect(await seatRefund(CS)).toBeNull();
    await press();
    t("seat_reservations").length = 0; // bought signed in: no reservation says so
    expect(await seatRefund(CS)).toEqual({ at: daysFrom(-50).getTime() });
  });

  it("Money counts the sale at what was paid, so the refund after it leaves what was kept", async () => {
    privately();
    await press();
    const sales = salesOf([grant()] as never, [], [], () => KID_ID, await canceledSales());
    expect(purchaseCharges(sales[0], Date.now()).map((c) => c.amount)).toEqual([1495]);
  });
});
