"use server";

// What a Private payment page asks the server (OrderPay.tsx), for both ways in: a package picked on the site (the
// signed-in payer's own order) and the founder's link (the token in its address). Neither ever sends a price.
import { z } from "zod";
import { stripe } from "@/lib/integrations/stripe/client";
import { dialPhone, okPhone } from "@/lib/marketing/lead-rules";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { readyToPay, settleOrder } from "@/lib/private-orders/pay";
import { orderById, orderByLink, changeUnpaid, type Order } from "@/lib/private-orders/store";
import { reservingAccount } from "@/lib/reserve/buyer";
import { roomToday } from "@/lib/security/day-limit";
import { TOO_MANY_TRIES, withinLimit } from "@/lib/security/rate-limit";
import { userIdOf } from "@/lib/tutor-portal/access";

const REF = z.union([
  z.object({ order: z.uuid() }).strict(),
  z.object({ link: z.string().regex(/^[A-Za-z0-9_-]{44}$/) }).strict(),
]);
export type OrderRef = z.infer<typeof REF>;
const WHO = z
  .object({ self: z.boolean(), name: z.string().max(80), email: z.string().max(254) })
  .nullable();
const SESSION = z.string().regex(/^cs_[A-Za-z0-9_]{10,200}$/);

/** The order, for somebody who may pay it. */
async function mine(input: unknown): Promise<Order | null> {
  const ref = REF.safeParse(input);
  if (!ref.success) return null;
  if ("link" in ref.data) return orderByLink(ref.data.link);
  const account = await reservingAccount();
  const userId = account && (await userIdOf(account.clerkId));
  const order = userId ? await orderById(ref.data.order) : null;
  return order?.payer_id === userId ? order : null;
}

/** Presses of Pay in a day from one account, or on one link: far more than anybody needs to pay once. */
const A_DAY = 40;

/** Asked as a payment is pressed. true: go on and charge. false: this page is out of date and loads again.
 *  `field`: which box `said` is about; none when it is about the payment. */
export async function orderReady(
  ref: OrderRef,
  input: { student: unknown; phone: string; zone?: string }
): Promise<boolean | { field?: "name" | "email"; said: string }> {
  const order = await mine(ref);
  const who = WHO.safeParse(input.student);
  // a link's page may leave the number we have as it is
  const kept = order?.made_for === "link" && !!order.payer_phone;
  const phone = z
    .string()
    .max(24)
    .refine((v) => okPhone(v) || (kept && !v))
    .safeParse(input.phone);
  const zone = z.string().max(64).catch("").parse(input.zone);
  if (!order || !who.success || !phone.success) return false;
  // the site's payer is the signed-in account (mine)
  const key = order.made_for === "link" ? order.id : order.payer_id;
  if (!(await withinLimit("form", `${key}`)) || !(await roomToday(`order-ready:${key}`, A_DAY)))
    return { said: TOO_MANY_TRIES };
  const answer = await readyToPay(order.id, who.data, phone.data, zone);
  if (answer.ok) return true;
  if (answer.why === "again") return false;
  const said = PRIVATE_ORDER.who.errors[answer.why];
  // about the payer's own account: there is no box for it
  if (answer.why === "cohort" || answer.why === "sat-date") return { said };
  return { field: answer.why === "name" ? "name" : "email", said };
}

/** The moment Stripe says the payment is made: the order is settled now. If that fails here Stripe's own message
 *  does it; either way the payment was taken, so the screen says so. */
export async function orderPaid(ref: OrderRef, session: string, phone?: string) {
  const paid = { state: "paid" as const, phone: "" };
  const id = SESSION.safeParse(session);
  const order = await mine(ref).catch(() => null);
  if (!order || !id.success) return paid;
  try {
    const found = await stripe.checkout.sessions.retrieve(id.data);
    if (found.metadata?.orderId !== order.id || found.status !== "complete") return paid;
    if (phone && okPhone(phone)) await changeUnpaid(order.id, { payer_phone: dialPhone(phone) });
    const state = await settleOrder(found);
    if (state === "returned") return { ...paid, said: "payment-returned" as const };
    return state === "clearing" ? { state: "clearing" as const, phone: "" } : paid;
  } catch (e) {
    console.error("[private-orders] could not settle on the page", e);
    return paid;
  }
}
