import "server-only";
/*
 * Paying for a Private order (store.ts). The page has two Stripe checkouts for one purchase, the list of ways and
 * the one-tap buttons, kept on the order so every tab opens the same two. Whichever is paid settles it, once:
 * paid_checkout is written while it is empty and never again, and the other checkout is closed. If two were
 * paid all the same (two cards at one moment), the second gives nothing and the founder is told to refund it.
 */
import type Stripe from "stripe";
import { alertGivenBack, moneyWentBack } from "@/lib/billing/given-back";
import { alertOnce, alertUntilSent } from "@/lib/billing/alerts";
import { money, saleText } from "@/lib/billing/alert-text";
import { bankFailed } from "@/lib/billing/rules";
import { trackServer } from "@/lib/analytics/server";
import { keepPhone } from "@/lib/checkout/keep-phone";
import { endsOnPaymentLine, holdsCohort, packageSaleEndsFor } from "@/lib/checkout/package-rules";
import { pageExpiry } from "@/lib/checkout/sale-window";
import { createOrderCheckout, getOrCreateCustomer, stripe } from "@/lib/integrations/stripe/client";
import { findStripePrice } from "@/lib/integrations/stripe/prices";
import { realZone } from "@/lib/calls/store";
import { dialPhone, okEmail, okName, okPhone } from "@/lib/marketing/lead-rules";
import { refusedName } from "@/lib/moderation/names";
import { appUrl, later } from "@/lib/reserve/notify";
import { giveHours } from "./join";
import {
  changeUnpaid,
  linkOver,
  orderById,
  orders,
  packOf,
  payPageOf,
  saveStudents,
  sure,
  type Order,
} from "./store";
import { inviteStudents, tellPayer } from "./tell";

type Session = Stripe.Checkout.Session;
export type OrderPayment =
  | {
      state: "open";
      clientSecret: string;
      tapSecret: string;
      /** A Pro plan of the student's that this ends: said before paying. */
      ends: string | null;
      /** The last payment was from a bank and never arrived. */
      retried: boolean;
    }
  | { state: "paid" | "clearing" }
  /** Turned off, or its days are up. */
  | { state: "over" }
  /** A student on it holds a Cohort seat: no hours beside it. */
  | { state: "cohort" }
  /** Stripe could not be asked: they may have just paid, so they are never sent to pay again. */
  | { state: "trouble" };

export const clerkOf = async (userId: string | null): Promise<string | null> => {
  if (!userId) return null;
  const row = sure(
    await orders().from("users").select("clerk_id").eq("id", userId).maybeSingle(),
    "the account"
  ) as { clerk_id: string | null } | null;
  return row?.clerk_id ?? null;
};
/** The student account an email belongs to. `other`: an account of another kind has it. */
export async function accountOf(email: string) {
  const row = email
    ? (sure(
        await orders()
          .from("users")
          .select("id, clerk_id, role")
          .eq("email", email.toLowerCase())
          .maybeSingle(),
        "the account"
      ) as { id: string; clerk_id: string; role: string } | null)
    : null;
  if (!row) return null;
  return row.role === "student"
    ? { id: row.id, clerkId: row.clerk_id }
    : { id: row.id, clerkId: row.clerk_id, other: true as const };
}

async function customerOf(o: Order): Promise<string> {
  if (o.stripe_customer_id) return o.stripe_customer_id;
  const clerk = await clerkOf(o.payer_id);
  const { id } = clerk
    ? await getOrCreateCustomer(clerk, o.payer_email, undefined, o.payer_name)
    : await stripe.customers.create(
        {
          email: o.payer_email,
          name: o.payer_name,
          ...(o.payer_phone ? { phone: o.payer_phone } : {}),
          metadata: { orderId: o.id },
        },
        { idempotencyKey: `private-order:${o.id}:customer` }
      );
  await changeUnpaid(o.id, { stripe_customer_id: id });
  return id;
}

/** A checkout of the order's, open to be paid; or what an earlier one came to. */
async function checkoutOf(o: Order, tap: boolean, customerId: string, expiresAt?: number) {
  const kept = tap ? o.tap_id : o.checkout_id;
  let retried = false;
  if (kept) {
    const session = await stripe.checkout.sessions.retrieve(kept, { expand: ["payment_intent"] });
    if (session.status === "open" && session.client_secret) return { session, retried };
    retried = bankFailed(session);
    if (session.status === "complete" && !retried) return { session, retried, done: true as const };
  }
  const session = await createOrderCheckout({
    customerId,
    orderId: o.id,
    pack: packOf(o),
    spec: o.pack ? findStripePrice(o.pack) : null,
    hours: o.hours,
    cents: o.amount_cents,
    buyerId: await clerkOf(o.payer_id),
    receiptEmail: o.payer_email,
    returnUrl: `${appUrl()}${payPageOf(o)}`,
    tap,
    ...(expiresAt ? { expiresAt } : {}),
    once: `private-order:${o.id}:${tap ? "tap" : "list"}:${kept ?? "first"}`,
  });
  if (!(await changeUnpaid(o.id, { [tap ? "tap_id" : "checkout_id"]: session.id })))
    return { session, retried, done: true as const };
  return { session, retried };
}

/** Whether any student on it may not have the hours. */
const anyCohort = async (o: Order) => {
  for (const s of o.students) {
    const account = await accountOf(s.email);
    if (account && !account.other && (await holdsCohort(account.clerkId))) return true;
  }
  return false;
};

/** What the payment page shows. */
export async function orderPayment(o: Order): Promise<OrderPayment> {
  if (o.paid_checkout) return { state: "paid" };
  try {
    // an earlier checkout may be paid already, even on a link that has since ended
    for (const id of [o.checkout_id, o.tap_id]) {
      if (!id) continue;
      const session = await stripe.checkout.sessions.retrieve(id, { expand: ["payment_intent"] });
      if (session.status !== "complete" || bankFailed(session)) continue;
      const done = await settleOrder(session);
      return { state: done === "clearing" ? "clearing" : "paid" };
    }
    if (linkOver(o)) return { state: "over" };
    if (o.made_for === "link" && (await anyCohort(o))) return { state: "cohort" };
    const page = pageExpiry(o.expires_at ? new Date(o.expires_at) : null, new Date());
    if (!page.open) return { state: "over" };
    const customerId = await customerOf(o);
    const [list, tap] = await Promise.all([
      checkoutOf(o, false, customerId, page.expiresAt),
      checkoutOf(o, true, customerId, page.expiresAt).catch((e) => {
        console.error("[private-orders] the one-tap checkout did not open", e);
        return null;
      }),
    ]);
    if ("done" in list || !list.session.client_secret) return { state: "trouble" };
    const known = o.made_for === "link" ? await accountOf(o.students[0]?.email ?? "") : null;
    return {
      state: "open",
      clientSecret: list.session.client_secret,
      tapSecret: tap && !("done" in tap) ? (tap.session.client_secret ?? "") : "",
      ends:
        known && !known.other
          ? await endsOnPaymentLine(known.clerkId, packOf(o), o.students[0].name).catch(() => null)
          : null,
      retried: list.retried,
    };
  } catch (e) {
    console.error("[private-orders] could not open the payment", e);
    return { state: "trouble" };
  }
}

export interface Who {
  self: boolean;
  name: string;
  email: string;
}
/** Why a payment may not go on. `field`: which box to go back to. */
export type NotReady = {
  ok: false;
  why: "name" | "email" | "own-email" | "cohort" | "sat-date" | "again";
};

/** Asked as a payment is pressed, before anything is charged: the student is kept, the phone too, and the order
 *  must still be there to pay. "again": the page is out of date and loads anew. */
export async function readyToPay(
  id: string,
  who: Who | null,
  phone: string,
  /** The browser's, for every time said to them later. */
  zone = ""
): Promise<{ ok: true } | NotReady> {
  const o = await orderById(id);
  if (!o || linkOver(o) || o.paid_checkout) return { ok: false, why: "again" };
  for (const checkout of [o.checkout_id, o.tap_id]) {
    if (!checkout) continue;
    const { status } = await stripe.checkout.sessions.retrieve(checkout);
    if (status === "complete") return { ok: false, why: "again" };
  }
  if (o.made_for === "site") {
    const clerk = await clerkOf(o.payer_id);
    if (!who || !clerk || !o.payer_id) return { ok: false, why: "again" };
    const name = who.self ? o.payer_name || o.payer_email : who.name.trim();
    const email = (who.self ? o.payer_email : who.email.trim()).toLowerCase();
    if (!who.self) {
      if (!okName(name) || refusedName(name)) return { ok: false, why: "name" };
      if (!okEmail(email)) return { ok: false, why: "email" };
      if (email === o.payer_email) return { ok: false, why: "own-email" };
    }
    const account = who.self ? { id: o.payer_id, clerkId: clerk } : await accountOf(email);
    if (account && "other" in account) return { ok: false, why: "own-email" };
    if (account) {
      if (await holdsCohort(account.clerkId)) return { ok: false, why: "cohort" };
      if (!pageExpiry(await packageSaleEndsFor(account.clerkId), new Date()).open)
        return { ok: false, why: "sat-date" };
    }
    await saveStudents(
      o.id,
      [{ name, email, ...(who.self ? { userId: o.payer_id } : {}) }],
      o.hours
    );
    if (!(await changeUnpaid(o.id, { for_self: who.self }))) return { ok: false, why: "again" };
  } else if (await anyCohort(o)) return { ok: false, why: "again" };
  await changeUnpaid(o.id, {
    ...(okPhone(phone) ? { payer_phone: dialPhone(phone) } : {}),
    zone: realZone(zone) || o.zone,
  });
  return { ok: true };
}

const idOf = (x: string | { id: string } | null) => (typeof x === "string" ? x : (x?.id ?? null));

/** The checkout is finished: Stripe's message and the page both call this, in either order. Throws when
 *  something could not be written, so Stripe sends it again; every step is safe to run twice. */
export async function settleOrder(
  session: Session,
  bank = false
): Promise<"paid" | "clearing" | "returned" | "twice" | "missing"> {
  const id = session.metadata?.orderId ?? "";
  if (!(await orderById(id))) return "missing";
  if (session.payment_status === "unpaid") return "clearing";
  if (await moneyWentBack(session.payment_intent)) {
    await alertGivenBack(session.id, "Private hours");
    return "returned";
  }
  const db = orders();
  const first = sure(
    await db
      .from("private_orders")
      .update({
        paid_checkout: session.id,
        paid_cents: session.amount_total ?? 0,
        paid_at: new Date().toISOString(),
      })
      .eq("id", id)
      .is("paid_checkout", null)
      .select("id"),
    "the payment"
  ) as unknown[];
  const o = (await orderById(id))!;
  if (o.paid_checkout !== session.id) {
    await alertUntilSent(`private-order-twice:${session.id}`, "private-order-twice", {
      subject: "Private hours paid twice: refund one",
      lines: [
        `${o.payer_name || o.payer_email} paid for the same hours twice. The second payment added nothing.`,
        `Refund checkout ${session.id} in Stripe. Keep ${o.paid_checkout}.`,
      ],
    });
    return "twice";
  }
  for (const other of [o.checkout_id, o.tap_id])
    if (other && other !== session.id)
      await stripe.checkout.sessions.expire(other).catch(() => null);
  const phone = o.payer_phone ?? session.customer_details?.phone ?? null;
  if (phone && !o.payer_phone)
    sure(await db.from("private_orders").update({ payer_phone: phone }).eq("id", id), "the phone");
  await payerIsParent(o);
  await keepPhone(await clerkOf(o.payer_id), phone, true);
  await giveHours(o, idOf(session.payment_intent));
  const hours = `Private tutoring, ${o.hours} ${o.hours === 1 ? "hour" : "hours"}`;
  const text = saleText({
    what: hours,
    amount: money(o.paid_cents ?? 0),
    buyer: {
      name: o.payer_name || null,
      email: o.payer_email,
      phone,
      role: o.for_self ? "student" : "parent",
    },
    bank,
    tutor: true,
  });
  await alertOnce(`sale:${session.id}`, "sale", {
    ...text,
    lines: [
      ...text.lines,
      ...(o.students.length
        ? o.students.map((s) => `Student: ${s.name}, ${s.email}, ${s.hours} hours`)
        : ["No student was named. Ask the family who the hours are for."]),
    ],
  });
  if (first.length) {
    await trackServer("paid", (await clerkOf(o.payer_id)) ?? `order:${o.id}`, {
      plan: packOf(o),
    });
    await later(() => Promise.allSettled([tellPayer(o), inviteStudents(o)]));
  }
  return "paid";
}

/** Somebody who bought for a student has a parent's account from here on (a new account becomes one). */
async function payerIsParent(o: Order) {
  const clerk = o.for_self ? null : await clerkOf(o.payer_id);
  if (!clerk) return;
  const { becomeParent } = await import("@/lib/parent/account");
  await becomeParent(clerk).catch((e) => console.error("[private-orders] parent account", e));
}
