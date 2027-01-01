import "server-only";
/*
 * Canceling a Cohort seat before its first class, or a Private package before its first session, from Admin
 * (founder, 2027-01-01). A refund of the whole payment ends a seat by itself (stripe-events.ts); this ends one
 * whose money goes back in part, or not at all, with the same steps, and says how much to give back
 * (give-back.ts). The founder makes the refund himself in Stripe: nothing here moves money.
 *
 * In order, so a stop halfway never leaves a family charged: the payments still to come are stopped in Stripe;
 * if Stripe refuses, nothing else changes. Then the record (seat-canceled.ts), then the plan, the reservation
 * and the place in the class. Every step can run again, and a cancel that stopped halfway is finished by
 * pressing again. Nobody is emailed.
 */
import type Stripe from "stripe";
import type { AdminUser } from "@/lib/auth/admin-guard";
import { logAdmin } from "@/lib/admin/portal/activity";
import { adb, fullName, type Row } from "@/lib/admin/portal/db";
import { stateOfBooking } from "@/lib/bookings/rules";
import { centralDay } from "@/lib/dates/test-day";
import { stripe } from "@/lib/integrations/stripe/client";
import { MARCH_PROGRAM, PRO_PLAN } from "@/lib/marketing/offer";
import { seatTerms } from "@/lib/plans/cohort-deposits";
import { openedAt, openingOf, seatClassOf, seatStartDay } from "@/lib/plans/cohort-opening";
import { allPrograms } from "@/lib/reserve/programs";
import type { Reservation } from "@/lib/reserve/types";
import { money } from "./alert-text";
import { claimOnce } from "./alerts";
import { moneyWentBack } from "./given-back";
import { backTotal, giveBack, type Paid } from "./give-back";
import { heldBy } from "./holds";
import { notAtStripe } from "./rules";
import { canceledSeat, finishCanceled, keepCanceled, type Canceled } from "./seat-canceled";
import { planLabel, removeCheckoutGrant, stopInstallments } from "./stripe-events";
import { LIVE_SUBSCRIPTION_STATUSES } from "./subscription-pick";

/** Said to the admin as it is. */
export class CannotCancel extends Error {}

/** A checkout's id, as the page's address holds it. */
export const CHECKOUT = /^cs_[A-Za-z0-9_]{6,200}$/;
/** What the founder's log calls it (admin_activity). */
const ACTION = "seat canceled";
const CLASS_TIER = "small_group";

export interface SeatView {
  checkout: string;
  kind: "cohort" | "private";
  /** "9-week Cohort", "Private 10". */
  what: string;
  student: string;
  /** Who paid: a name, or the email they paid with. */
  family: string;
  /** The student's email, then the payer's. */
  emails: string[];
  /** The student's account (users.id), once there is one. */
  userId: string | null;
  /** The class they sit in; null before they are placed in one. */
  classId: string | null;
  className: string | null;
  /** The first class: its time once it is on the calendar, else the day it was sold with. */
  firstClass: string | null;
  /** What can be done: cancel it, finish a cancel that stopped halfway, or nothing, and `why`. */
  state: "open" | "halfway" | "canceled" | "no";
  why: string | null;
  /** The day Pro opened for it, or opens; null while the class has no day. */
  proDay: string | null;
  proOpen: boolean;
  payments: Canceled["payments"];
  keptCents: number;
  /** Stripe's customer with payments still to come after a deposit; null when there are none to stop. */
  customer: string | null;
  /** How many of them are left. */
  toCome: number;
  /** They pay for Pro as well, apart from this. */
  ownPro: boolean;
  /** Private sessions still on the calendar. */
  booked: number;
  /** Who canceled it, when and why. */
  record: { at: string; by: string; why: string | null } | null;
}

type Db = PromiseLike<{ data: unknown; error: { message: string } | null }>;
async function must<T>(query: Db): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`the seat could not be read: ${error.message}`);
  return data as T;
}
const idOf = (x: string | { id: string } | null | undefined) =>
  typeof x === "string" ? x : (x?.id ?? null);
const one = <T>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

const chargeOf = (pi: Stripe.PaymentIntent | string | null): Stripe.Charge | null => {
  const charge = pi && typeof pi !== "string" ? pi.latest_charge : null;
  return charge && typeof charge !== "string" ? charge : null;
};
const paidWith = (pi: string, what: string, charge: Stripe.Charge): Paid => ({
  id: pi,
  what,
  cents: charge.amount,
  refunded: charge.amount_refunded,
});

// ---------- the payments of a deposit seat ----------

/** Its schedule's subscription, once it has begun, and whether anything can still be charged. */
async function scheduleOf(customer: string | null, checkout: string) {
  if (!customer) return { sub: null, going: false };
  const { data } = await stripe.subscriptionSchedules.list({ customer, limit: 20 });
  const made = data.find((s) => s.metadata?.checkout_session === checkout);
  return {
    sub: idOf(made?.subscription) ?? idOf(made?.released_subscription),
    going: !!made && !["canceled", "completed"].includes(made.status),
  };
}

const invoicesOf = async (sub: string | null) =>
  sub ? (await stripe.invoices.list({ subscription: sub, limit: 20 })).data : [];

/** The payments taken since the deposit (the first one falls on the morning of the first class), oldest first. */
async function installmentsPaid(sub: string | null): Promise<Paid[]> {
  const paid = (await invoicesOf(sub)).filter((i) => i.status === "paid" && i.amount_paid > 0);
  const out: Paid[] = [];
  for (const [n, invoice] of paid.reverse().entries()) {
    const { data } = await stripe.invoicePayments.list({
      invoice: invoice.id,
      status: "paid",
      limit: 1,
    });
    const id = idOf(data[0]?.payment.payment_intent);
    const charge = id
      ? chargeOf(await stripe.paymentIntents.retrieve(id, { expand: ["latest_charge"] }))
      : null;
    if (!id || !charge) throw new Error(`the payment of ${invoice.id} could not be read`);
    out.push(paidWith(id, `Payment ${n + 1} of ${MARCH_PROGRAM.installments.count}`, charge));
  }
  return out;
}

/** Nothing more is charged: the schedule ends, and a payment billed but not taken yet is called off. */
async function stopPayments(customer: string | null, checkout: string): Promise<void> {
  // a second try: another tab may have stopped it between this read and its cancel
  await stopInstallments(customer, checkout).catch(() => stopInstallments(customer, checkout));
  const { sub } = await scheduleOf(customer, checkout);
  for (const invoice of await invoicesOf(sub)) {
    if (!invoice.id) continue;
    if (invoice.status === "draft")
      await stripe.invoices.finalizeInvoice(invoice.id, { auto_advance: false });
    if (invoice.status === "draft" || invoice.status === "open")
      await stripe.invoices.voidInvoice(invoice.id);
  }
}

// ---------- reading it ----------

type Member = {
  cohort_id: string;
  joined_at: string;
  cohort: { name: string; tier: string | null; sat_date: string | null } | null;
};

/** The class this seat is in, and when its first class is. */
async function classOf(
  userId: string | null,
  sold: { programId: string | null; cohortId: string | null; paidAt: string },
  startDay: string | null
) {
  const members = userId
    ? await must<Member[]>(
        adb()
          .from("cohort_members")
          .select(
            "cohort_id, joined_at, cohort:cohorts!cohort_members_cohort_id_fkey (name, tier, sat_date)"
          )
          .eq("user_id", userId)
          .is("left_at", null)
      )
    : [];
  const own = seatClassOf(
    sold,
    members.flatMap((m) => {
      const c = one(m.cohort);
      if (c?.tier !== CLASS_TIER) return [];
      return [{ id: m.cohort_id, name: c.name, satDate: c.sat_date, joinedAt: m.joined_at }];
    })
  );
  const [first] = own
    ? await must<{ scheduled_start: string }[]>(
        adb()
          .from("sessions")
          .select("scheduled_start")
          .eq("cohort_id", own.id)
          .neq("status", "cancelled")
          .order("scheduled_start")
          .limit(1)
      )
    : [];
  const firstSession = first?.scheduled_start ?? null;
  return {
    own,
    first:
      firstSession ??
      startDay ??
      seatStartDay({ programId: sold.programId, startDay: null }, own && { ...own, firstSession }),
  };
}

/** The first class has begun. On a day with no time yet, from the morning. */
const begun = (first: string | null, now: Date) =>
  !!first && (first.length > 10 ? Date.parse(first) <= now.getTime() : first <= centralDay(now));

/** The Private sessions since the package was paid: whether one has used an hour, and those to come. */
async function sessionsSince(userId: string | null, paidAt: string, now: Date) {
  if (!userId) return { used: false, booked: 0 };
  const list = await must<
    {
      status: string;
      scheduled_start: string;
      duration_minutes: number | null;
      credit_forfeited: boolean | null;
    }[]
  >(
    adb()
      .from("bookings")
      .select("status, scheduled_start, duration_minutes, credit_forfeited")
      .eq("student_id", userId)
      .eq("plan_tier", "private")
      .gte("scheduled_start", paidAt)
      .limit(1000)
  );
  const states = list.map((b) => {
    const start = Date.parse(b.scheduled_start);
    const state = stateOfBooking(
      {
        status: b.status,
        start,
        minutes: b.duration_minutes ?? 60,
        creditForfeited: !!b.credit_forfeited,
      },
      now.getTime()
    );
    return state === "booked" && start <= now.getTime() ? "done" : state;
  });
  return {
    used: states.some((s) => s === "done" || s === "missed" || s === "unclear"),
    booked: states.filter((s) => s === "booked").length,
  };
}

/** One seat or package as the page shows it, by the checkout that paid for it. Null when that gave nothing.
 *  Throws when the database or Stripe cannot be read: nothing is guessed about money. */
export async function readSeat(checkout: string, now = new Date()): Promise<SeatView | null> {
  if (!CHECKOUT.test(checkout)) return null;
  const db = adb();
  const [grant, seat, kept] = await Promise.all([
    must<{ user_id: string; plan_id: string; starts_at: string } | null>(
      db
        .from("plan_grants")
        .select("user_id, plan_id, starts_at")
        .eq("source", "purchase")
        .eq("source_ref", checkout)
        .maybeSingle()
    ),
    must<Reservation | null>(
      db
        .from("seat_reservations")
        .select("*")
        .eq("stripe_checkout_session_id", checkout)
        .neq("status", "started")
        .maybeSingle()
    ),
    canceledSeat(checkout),
  ]);
  if (!grant && !seat) return null;
  const planId = grant?.plan_id ?? MARCH_PROGRAM.planId;
  const clerkId = grant?.user_id ?? seat?.clerk_user_id ?? null;
  const person = clerkId
    ? await must<Row | null>(
        db
          .from("users")
          .select("id, first_name, last_name, email")
          .eq("clerk_id", clerkId)
          .maybeSingle()
      )
    : null;
  const userId = person ? String(person.id) : null;
  const session = await stripe.checkout.sessions
    .retrieve(checkout, { expand: ["payment_intent.latest_charge"] })
    .catch((e: unknown) => {
      if (notAtStripe(e)) return null;
      throw e;
    });
  const paidAt = seat?.paid_at ?? grant?.starts_at ?? now.toISOString();
  const student = person ? fullName(person) : (seat?.student_first_name ?? "A student");
  const email = seat?.parent_email ?? session?.customer_details?.email ?? null;
  const cohort = planId === MARCH_PROGRAM.planId;
  const deposit = cohort && session?.metadata?.term === "installments";
  const customer = deposit
    ? (idOf(session?.customer) ?? seat?.stripe_customer_id ?? null)
    : (kept?.customer ?? null);
  const logged = kept
    ? await must<{ words: string }[]>(
        db
          .from("admin_activity")
          .select("words")
          .eq("action", ACTION)
          .eq("subject", subjectOf(checkout, userId))
          .limit(1)
      ).catch(() => [])
    : [];
  const by = kept
    ? await must<Row | null>(
        db.from("users").select("first_name, last_name, email").eq("id", kept.by).maybeSingle()
      )
    : null;
  const base = {
    checkout,
    student,
    family: seat?.parent_name ?? session?.customer_details?.name ?? email ?? student,
    emails: [...new Set([person?.email, email].filter((e): e is string => !!e))],
    userId,
    customer,
    ownPro: clerkId ? await paysPro(clerkId) : false,
    record: kept && { at: kept.at, by: fullName(by), why: logged[0]?.words ?? null },
  };
  const refused = (why: string) => ({ state: "no" as const, why });
  /** What the record, the payment and the calendar allow. */
  const allowed = async (started: string | null): Promise<Pick<SeatView, "state" | "why">> => {
    if (kept) return { state: kept.done ? "canceled" : "halfway", why: null };
    if (!session)
      return refused("Stripe does not know this payment, so it can't be canceled here.");
    const charge = chargeOf(session.payment_intent);
    if (seat?.status === "cancelled" || charge?.refunded)
      return refused("It has ended already: the whole payment went back.");
    if (session.payment_status === "unpaid")
      return refused("The payment has not arrived yet, so there is nothing to cancel.");
    if (
      (await heldBy(checkout)) ||
      (charge?.disputed && (await moneyWentBack(session.payment_intent)))
    )
      return refused(
        "The payer's bank is deciding on this payment. What it bought is off until it answers."
      );
    return started ? refused(started) : { state: "open", why: null };
  };
  const first = chargeOf(session?.payment_intent ?? null);
  const firstPaid = (what: string): Paid[] =>
    first ? [paidWith(idOf(session!.payment_intent)!, what, first)] : [];
  const shares = (paid: Paid[], proOpen: boolean) =>
    kept ? { payments: kept.payments, keptCents: kept.keptCents } : giveBack(paid, proOpen);

  if (!cohort) {
    const { used, booked } = await sessionsSince(userId, paidAt, now);
    return {
      ...base,
      kind: "private",
      what: planLabel(planId),
      classId: null,
      className: null,
      firstClass: null,
      // Private opens Pro the day it is paid
      proDay: paidAt,
      proOpen: true,
      toCome: 0,
      booked,
      ...shares(firstPaid(planLabel(planId)), true),
      ...(await allowed(
        used
          ? "A session has been used, so it can't be canceled here. A refund now follows the Terms, in Stripe."
          : null
      )),
    };
  }

  const terms = await seatTerms(checkout, clerkId);
  const programId = seat?.program_id ?? session?.metadata?.programId ?? null;
  const { own, first: firstClass } = await classOf(
    userId,
    { programId, cohortId: session?.metadata?.cohort_id ?? null, paidAt },
    terms?.startDay ?? null
  );
  const opening = openingOf(terms, now);
  const proDay = kept ? kept.proDay : opening.open ? openedAt(terms, paidAt, now) : opening.at;
  const proOpen = kept ? kept.proOpen : opening.open;
  const { sub, going } = deposit && !kept ? await scheduleOf(customer, checkout) : NO_SCHEDULE;
  const since = await installmentsPaid(sub);
  const program = allPrograms().find((p) => p.id === programId);
  return {
    ...base,
    kind: "cohort",
    what: MARCH_PROGRAM.planName,
    classId: own?.id ?? null,
    className: own?.name ?? (program ? `The ${program.month} SAT class, not placed yet` : null),
    firstClass,
    proDay,
    proOpen,
    toCome: going ? Math.max(0, MARCH_PROGRAM.installments.count - since.length) : 0,
    booked: 0,
    ...shares([...firstPaid(deposit ? "Deposit" : "Paid in full"), ...since], proOpen),
    ...(await allowed(
      begun(firstClass, now)
        ? "Classes have started, so it can't be canceled here. A refund now follows the Terms, in Stripe."
        : null
    )),
  };
}
const NO_SCHEDULE = { sub: null, going: false };

async function paysPro(clerkId: string): Promise<boolean> {
  const subs = await must<{ status: string }[]>(
    adb().from("subscriptions").select("status").eq("user_id", clerkId).eq("plan_id", PRO_PLAN.id)
  );
  return subs.some((s) => LIVE_SUBSCRIPTION_STATUSES.has(s.status));
}

/** Names the account too, so the words go when the person is deleted (erase_person). */
const subjectOf = (checkout: string, userId: string | null) =>
  `${checkout}:${userId ?? "no-account"}`;

// ---------- canceling it ----------

/** Cancels it, or finishes a cancel that stopped halfway. Pressing again after that changes nothing. `shownBack`:
 *  the cents to give back as the page showed them, so what he confirmed is what is done. Throws CannotCancel
 *  with the words to show. */
export async function cancelSeat(
  admin: Pick<AdminUser, "userId">,
  input: { checkout: string; why: string; shownBack: number },
  now = new Date()
): Promise<string> {
  const { checkout } = input;
  const seat = await readSeat(checkout, now);
  if (!seat) throw new CannotCancel("That seat was not found.");
  if (seat.state === "canceled") return "It was canceled already. Nothing changed.";
  if (seat.state === "no") throw new CannotCancel(seat.why ?? "It can't be canceled here.");
  if (seat.state === "open" && backTotal(seat.payments) !== input.shownBack)
    throw new CannotCancel("The amount to give back just changed. Nothing was done. Look again.");

  try {
    await stopPayments(seat.customer, checkout);
  } catch (e) {
    console.error("[cancel seat] Stripe did not stop the payments:", e);
    throw new CannotCancel(
      "Stripe did not stop every payment still to come, so the seat was not canceled. Try again."
    );
  }
  let record = { payments: seat.payments, keptCents: seat.keptCents };
  try {
    if (seat.state === "open") {
      // read again now that nothing more can be charged: a payment may have gone through meanwhile
      const settled = await readSeat(checkout, now);
      if (!settled) throw new Error("the seat could not be read again");
      record = { payments: settled.payments, keptCents: settled.keptCents };
      if (!settled.record)
        await keepCanceled(checkout, {
          at: now.toISOString(),
          by: admin.userId,
          customer: seat.customer,
          ...record,
          proDay: settled.proDay,
          proOpen: settled.proOpen,
        });
    }
    await endSeat(seat, now);
    // made while this ran (a payment message a moment late): stopped as well
    await stopPayments(seat.customer, checkout);
    if (await finishCanceled(checkout)) await tell(admin, seat, record.payments, input.why);
  } catch (e) {
    console.error("[cancel seat] stopped halfway:", e);
    throw new CannotCancel(
      "The payments still to come are stopped, but the seat is not fully off yet. Press it again to finish."
    );
  }
  const back = backTotal(record.payments);
  return back
    ? `Canceled. Now give back ${money(back)} in Stripe.`
    : "Canceled. There is nothing to give back.";
}

/** The same end as a refund of the whole payment (stripe-events.ts), and the place in the class. */
async function endSeat(seat: SeatView, now: Date): Promise<void> {
  await removeCheckoutGrant(seat.checkout);
  if (!seat.userId || !seat.classId) return;
  await must(
    adb()
      .from("cohort_members")
      .update({ left_at: now.toISOString() })
      .eq("user_id", seat.userId)
      .eq("cohort_id", seat.classId)
      .is("left_at", null)
  );
}

/** His log, and a line on Today until the money is given back. Neither is an email. */
async function tell(
  admin: Pick<AdminUser, "userId">,
  seat: SeatView,
  payments: Canceled["payments"],
  why: string
) {
  await logAdmin(admin, ACTION, subjectOf(seat.checkout, seat.userId), why);
  const back = backTotal(payments);
  if (!back) return;
  await claimOnce(`seat-canceled:${seat.checkout}`, "seat-canceled", {
    subject: `ACTION: Give back ${money(back)}, ${seat.what} canceled, ${seat.student}`,
    lines: [
      `You canceled ${seat.what} for ${seat.student}. Give back ${money(back)} in Stripe.`,
      ...payments
        .filter((p) => p.back)
        .map((p) => `${p.what}: give back ${money(p.back)} of ${money(p.cents)}. ${p.id}`),
      // opens the person from Today, and lets the line go when they are deleted (erase_person)
      ...seat.emails,
    ],
  });
}
