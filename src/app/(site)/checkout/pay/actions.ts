"use server";

// The plan payment page's two calls (see page.tsx beside it).
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { confirmPlanPaid, stillPayable } from "@/lib/checkout/plan-pay";

const sessionSchema = z.string().regex(/^cs_[A-Za-z0-9_]{10,200}$/);

/** Asked as Pay is pressed (stillPayable). `purchases`: how many were counted when the page was made; `told`: what
 *  the page says that paying does to a plan the student has. */
export async function planPayable(
  session: string,
  purchases: number,
  told: string | null
): Promise<boolean> {
  const id = sessionSchema.safeParse(session);
  const count = z.number().int().min(0).safeParse(purchases);
  const line = z.string().max(600).nullable().safeParse(told);
  const { userId } = await safeAuth();
  if (!id.success || !count.success || !line.success || !userId) return false;
  return stillPayable(userId, id.data, count.data, line.data);
}

/** The moment Stripe says the payment is made: the account holds the plan now, so the portal it opens
 *  next already shows it. If this could not be written, Stripe's own message writes it; either way the
 *  payment was taken, so the screen says paid (or, from a bank, that the payment is on its way). */
export async function planPaid(session: string) {
  const id = sessionSchema.safeParse(session);
  const { userId } = await safeAuth();
  const done = id.success && userId ? await confirmPlanPaid(userId, id.data) : false;
  return done || { state: "paid" as const, phone: "", ended: null };
}
