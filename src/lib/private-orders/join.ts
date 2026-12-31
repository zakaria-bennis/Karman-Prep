import "server-only";
/*
 * The hours of a paid order (store.ts) reach the student. A brand-new account under the email they were bought for
 * has them as it opens. A student who already has an account is asked first: their hours wait behind their own link
 * (/join/hours/<token>), and if taking them ends their Pro plan the page says so before they press. Only a payer's
 * own hours, and those of a student already connected to the payer, go on as they are paid. Paying connects no
 * parent to a student: the parent asks, and the student answers in their Settings (askToConnect), as on a paid
 * Cohort seat.
 *
 * The link is signed and one account's: the first student account to open it holds it. It gives nothing while the
 * payment is refunded or disputed, and no hours beside a Cohort seat (the founder is told).
 *
 * user_id is written first (whose they are) and joined_at last (all of it is done), so a try that stopped half way
 * is finished by the next one: Stripe's message, the student's press, or finishJoins each hour.
 */
import { alertOnce } from "@/lib/billing/alerts";
import { moneyWentBack } from "@/lib/billing/given-back";
import {
  billedPlanNames,
  buyerOfCheckout,
  endPlanOrAlert,
  holdsCohort,
} from "@/lib/checkout/package-rules";
import { stripe } from "@/lib/integrations/stripe/client";
import { askToConnect } from "@/lib/parent/invites";
import { recordPurchaseGrant } from "@/lib/plans";
import { shares } from "./price";
import { orderById, orders, packOf, sure, type Order, type OrderStudent } from "./store";

export type Joined =
  | "joined"
  | "yours"
  | "taken"
  | "unpaid"
  | "not-a-student"
  | "cohort"
  /** Taking them ends their Pro plan, and nobody has told them yet: nothing was done. */
  | "ends";
type Account = { id: string; clerk_id: string; role: string | null };

/** One student's hours go on this account. Safe to run again at any point: it goes on from where it stopped.
 *  `told`: it was said, before this, that their Pro plan ends by it. */
export async function joinHours(
  o: Order,
  s: OrderStudent,
  account: Account,
  { payment, told = false }: { payment?: string | null; told?: boolean } = {}
): Promise<Joined> {
  if (!o.paid_checkout) return "unpaid";
  if (account.role !== "student" || (account.id === o.payer_id && !o.for_self))
    return "not-a-student";
  // given once and the account deleted since: they were used, and are nobody's to take again
  if (s.joined_at && !s.user_id) return "taken";
  if (s.user_id && s.user_id !== account.id) return "taken";
  if (s.joined_at) return "yours";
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
  // whoever holds them already said yes: that try is only being finished
  if (!told && !s.user_id && (await billedPlanNames(account.clerk_id)).length) return "ends";
  // held by whoever writes first; asked again by the same account, it is theirs already
  const claim = async (free: boolean) => {
    const save = orders()
      .from("private_order_students")
      .update({ user_id: account.id })
      .eq("id", s.id)
      .is("joined_at", null);
    const rows = await (free ? save.is("user_id", null) : save.eq("user_id", account.id)).select(
      "id"
    );
    return (sure(rows, "the hours") as unknown[]).length > 0;
  };
  if (!(await claim(true)) && !(await claim(false))) {
    // the same account's other try may have finished between the read and this write
    const now = (await orderById(o.id))?.students.find((x) => x.id === s.id);
    return now?.user_id === account.id && now.joined_at ? "yours" : "taken";
  }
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
    buyerId: buyerOfCheckout(session),
  });
  if (o.payer_id && o.payer_id !== account.id)
    await askToConnect(account.id, o.payer_id).catch((e) =>
      console.error("[private-orders] the parent was not asked for", e)
    );
  sure(
    await orders()
      .from("private_order_students")
      .update({ joined_at: new Date().toISOString() })
      .eq("id", s.id)
      .eq("user_id", account.id)
      .is("joined_at", null),
    "the hours"
  );
  return "joined";
}

/** Whether this student said yes to this parent: they are connected. */
export async function connected(parentId: string | null, studentId: string): Promise<boolean> {
  if (!parentId) return false;
  const rows = sure(
    await orders()
      .from("parent_student_links")
      .select("student_user_id")
      .eq("parent_user_id", parentId)
      .eq("student_user_id", studentId)
      .limit(1),
    "the connection"
  ) as unknown[];
  return rows.length > 0;
}

/** As it is paid: the payer's own hours, and a connected student's, go on now. Everybody else is invited. One that
 *  fails does not hold up the others; it is thrown at the end, so the whole is tried again. */
export async function giveHours(o: Order, payment: string | null): Promise<void> {
  const failed: unknown[] = [];
  for (const s of o.students) {
    if (s.joined_at) continue;
    try {
      const find = orders().from("users").select("id, clerk_id, role");
      const account = sure(
        await (s.user_id ? find.eq("id", s.user_id) : find.eq("email", s.email)).maybeSingle(),
        "the student's account"
      ) as Account | null;
      if (!account) continue;
      if (!o.for_self && s.user_id !== account.id && !(await connected(o.payer_id, account.id)))
        continue;
      // the founder's link and a student's own payment page both say what ends before the payment. A parent on
      // the site types the student as they pay, so there the student is asked instead
      const told = o.for_self || o.made_for === "link";
      const done = await joinHours(o, s, account, { payment, told });
      console.log(`[private-orders] ${o.id}: hours for student ${s.id}: ${done}`);
    } catch (e) {
      failed.push(e);
    }
  }
  if (failed.length) throw failed[0];
}

/** A brand-new student account: the hours bought for its email are there when it first opens. Never throws; the
 *  student's own link does the same, and one left half done is finished within the hour (finishJoins). */
export async function hoursForNewAccount(email: string, account: Omit<Account, "role">) {
  try {
    const rows = sure(
      await orders()
        .from("private_order_students")
        .select("id, order_id, user_id")
        .eq("email", email.toLowerCase())
        .is("joined_at", null)
        .order("order_id")
        .limit(20),
      "the waiting hours"
    ) as { id: string; order_id: string; user_id: string | null }[];
    for (const row of rows) {
      if (row.user_id && row.user_id !== account.id) continue;
      const o = await orderById(row.order_id);
      const s = o?.students.find((x) => x.id === row.id);
      if (o?.paid_checkout && s)
        await joinHours(o, s, { ...account, role: "student" }).catch((e) =>
          console.error("[private-orders] waiting hours were not added", e)
        );
    }
  } catch (e) {
    console.error("[private-orders] waiting hours were not added", e);
  }
}

/** Every hour: hours somebody took whose last steps did not go through. Never throws. */
export async function finishJoins(): Promise<number> {
  let done = 0;
  try {
    const rows = sure(
      await orders()
        .from("private_order_students")
        .select("id, order_id, account:users (id, clerk_id, role), private_orders!inner (id)")
        .not("user_id", "is", null)
        .is("joined_at", null)
        .not("private_orders.paid_checkout", "is", null)
        .is("private_orders.refunded_at", null)
        .limit(20),
      "the hours left half done"
    ) as unknown as { id: string; order_id: string; account: Account | null }[];
    for (const row of rows) {
      const o = row.account && (await orderById(row.order_id));
      const s = o?.students.find((x) => x.id === row.id);
      if (!o || !s) continue;
      const got = await joinHours(o, s, row.account!).catch((e) =>
        console.error("[private-orders] hours are still not added", e)
      );
      if (got === "joined") done += 1;
    }
  } catch (e) {
    console.error("[private-orders] hours left half done could not be read", e);
  }
  return done;
}
