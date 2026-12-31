import "server-only";
/*
 * The hours of a paid order (store.ts) reach the student. One who has an account under the email they were bought
 * for has them at once; anyone else opens their own link (/join/hours/<token>) with the account they make, and
 * the hours wait until then. Paying connects no parent to a student: the parent asks, and the student answers in
 * their Settings (askToConnect), as on a paid Cohort seat.
 *
 * The link is signed and one account's: the first student account to open it holds it. It gives nothing while the
 * payment is refunded or disputed, and no hours beside a Cohort seat (the founder is told).
 */
import { alertOnce } from "@/lib/billing/alerts";
import { moneyWentBack } from "@/lib/billing/given-back";
import { endPlanOrAlert, holdsCohort } from "@/lib/checkout/package-rules";
import { stripe } from "@/lib/integrations/stripe/client";
import { askToConnect } from "@/lib/parent/invites";
import { recordPurchaseGrant } from "@/lib/plans";
import { shares } from "./price";
import { orderById, orders, packOf, sure, type Order, type OrderStudent } from "./store";

export type Joined = "joined" | "yours" | "taken" | "unpaid" | "not-a-student" | "cohort";
type Account = { id: string; clerk_id: string; role: string | null };

/** One student's hours go on this account. Safe to run twice. */
export async function joinHours(
  o: Order,
  s: OrderStudent,
  account: Account,
  payment?: string | null
): Promise<Joined> {
  if (!o.paid_checkout) return "unpaid";
  if (account.role !== "student" || (account.id === o.payer_id && !o.for_self))
    return "not-a-student";
  if (s.user_id && s.user_id !== account.id) return "taken";
  // one account cannot take a brother's or sister's hours as well
  if (o.students.some((x) => x.id !== s.id && x.user_id === account.id)) return "taken";
  const session = await stripe.checkout.sessions.retrieve(o.paid_checkout);
  if (await moneyWentBack(payment ?? session.payment_intent)) return "unpaid";
  if (await holdsCohort(account.clerk_id)) {
    await alertOnce(`private-order-cohort:${s.id}`, "cohort-package", {
      subject: "Private hours paid for a Cohort student",
      lines: [
        `${s.name} holds a Cohort seat, so their ${s.hours} Private hours were not added.`,
        `Refund checkout ${o.paid_checkout} in Stripe, or move them off the seat and they can open their link again.`,
      ],
    });
    return "cohort";
  }
  // held by whoever writes first; asked again by the same account, it is theirs already
  const claim = async (free: boolean) => {
    const save = orders()
      .from("private_order_students")
      .update({ user_id: account.id, joined_at: s.joined_at ?? new Date().toISOString() })
      .eq("id", s.id);
    const rows = await (free ? save.is("user_id", null) : save.eq("user_id", account.id)).select(
      "id"
    );
    return (sure(rows, "the hours") as unknown[]).length > 0;
  };
  if (!(await claim(true)) && !(await claim(false))) return "taken";
  const paid = shares(o.paid_cents ?? 0, o.students.length);
  await recordPurchaseGrant({
    userId: account.clerk_id,
    planId: packOf(o),
    checkoutSessionId: o.paid_checkout,
    hours: s.hours,
    paidCents: paid[o.students.findIndex((x) => x.id === s.id)] ?? 0,
  });
  await endPlanOrAlert(account.clerk_id, {
    id: session.id,
    created: session.created,
    planId: packOf(o),
    paymentIntent: session.payment_intent,
    customer: session.customer,
    buyerId: session.metadata?.buyerId ?? null,
  });
  if (o.payer_id && o.payer_id !== account.id)
    await askToConnect(account.id, o.payer_id).catch((e) =>
      console.error("[private-orders] the parent was not asked for", e)
    );
  return s.joined_at ? "yours" : "joined";
}

/** As it is paid: every student who already has an account gets their hours now. */
export async function giveHours(o: Order, payment: string | null): Promise<void> {
  for (const s of o.students) {
    if (s.joined_at) continue;
    const find = orders().from("users").select("id, clerk_id, role");
    const account = sure(
      await (s.user_id ? find.eq("id", s.user_id) : find.eq("email", s.email)).maybeSingle(),
      "the student's account"
    ) as Account | null;
    if (!account) continue;
    const done = await joinHours(o, s, account, payment);
    console.log(`[private-orders] ${o.id}: hours for student ${s.id}: ${done}`);
  }
}

/** A brand-new student account: the hours bought for its email are there when it first opens. Never throws; the
 *  student's own link does the same. */
export async function hoursForNewAccount(email: string, account: Omit<Account, "role">) {
  try {
    const rows = sure(
      await orders()
        .from("private_order_students")
        .select("order_id")
        .eq("email", email.toLowerCase())
        .is("user_id", null)
        .limit(5),
      "the waiting hours"
    ) as { order_id: string }[];
    for (const row of rows) {
      const o = await orderById(row.order_id);
      const s = o?.students.find((x) => x.email === email.toLowerCase());
      if (o?.paid_checkout && s) await joinHours(o, s, { ...account, role: "student" });
    }
  } catch (e) {
    console.error("[private-orders] waiting hours were not added", e);
  }
}
