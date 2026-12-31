import "server-only";
/*
 * What the founder's refund and dispute alerts say of a Private order (store.ts), which the payment itself does not
 * know: who paid, with or without an account, every student it was for, and the sessions they still have booked.
 */
import { NOT_TAKEN, type Buyer } from "@/lib/billing/alert-text";
import { sessionsBooked } from "@/lib/billing/stripe-events";
import { firstName, hoursWords } from "@/lib/marketing/private-order-copy";
import { clerkOf } from "./pay";
import { orderById, orders, sure } from "./store";

export interface OrderAbout {
  /** The checkout that paid it. A second payment of the same order gave nothing. */
  paidBy: string | null;
  buyer: Buyer;
  /** One line a student. */
  students: string[];
  /** The accounts that hold its hours. */
  accounts: string[];
  /** "Maya: Monday, March 1 at 5:00 PM CST". */
  booked: () => Promise<string[]>;
}

/** Null when there is no such order. Throws when it could not be read, so the alert never leaves anybody out. */
export async function aboutOrder(id: string): Promise<OrderAbout | null> {
  const o = await orderById(id);
  if (!o) return null;
  const students = await Promise.all(
    o.students.map(async (s) => ({ ...s, clerk: await clerkOf(s.user_id) }))
  );
  const with_ = students.flatMap((s) =>
    s.clerk ? [{ name: firstName(s.name), clerk: s.clerk }] : []
  );
  return {
    paidBy: o.paid_checkout,
    buyer: {
      name: o.payer_name || null,
      email: o.payer_email,
      phone: o.payer_phone,
      role: o.for_self ? "student" : "parent",
    },
    students: students.map(
      (s) =>
        `Student: ${s.name}, ${s.email}, ${hoursWords(s.hours)}${s.user_id || s.joined_at ? "" : NOT_TAKEN}`
    ),
    accounts: with_.map((s) => s.clerk),
    booked: async () =>
      (
        await Promise.all(
          with_.map(async (s) => (await sessionsBooked(s.clerk)).map((at) => `${s.name}: ${at}`))
        )
      ).flat(),
  };
}

/** Its whole payment went back, for good: nothing of it waits for anybody any more. A second payment of the same
 *  order that is refunded changes nothing. */
export async function orderRefunded(id: string, checkout: string): Promise<void> {
  sure(
    await orders()
      .from("private_orders")
      .update({ refunded_at: new Date().toISOString() })
      .eq("id", id)
      .eq("paid_checkout", checkout)
      .is("refunded_at", null),
    "the refund"
  );
}
