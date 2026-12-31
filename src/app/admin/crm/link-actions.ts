"use server";

// The founder's payment link for a family, made on their contact's card after the call (founder, 2026-12-30).
// Admin only; every number is worked out again here, and only the family's own page can take the payment.
import { z } from "zod";
import { AdminRequiredError, requireAdmin } from "@/lib/auth/admin-guard";
import { centralMoment } from "@/lib/admin/portal/workshop-rules";
import { zoneOfFamily } from "@/lib/calls/store";
import { bankFailed } from "@/lib/billing/rules";
import { stripe } from "@/lib/integrations/stripe/client";
import { okEmail, okName, okPhone } from "@/lib/marketing/lead-rules";
import { ORDER_HOURS_MAX, ORDER_STUDENTS_MAX } from "@/lib/private-orders/price";
import {
  changeUnpaid,
  linkOver,
  makeLink,
  orderById,
  type Order,
} from "@/lib/private-orders/store";
import { mailLink } from "@/lib/private-orders/tell";

export type LinkResult = { ok: true } | { ok: false; error: string };

const NEW = z.object({
  payer: z.object({
    name: z.string().trim().max(80).refine(okName, "Add the parent's name."),
    email: z.string().trim().max(254).refine(okEmail, "This contact needs an email first."),
    phone: z.string().max(24).refine(okPhone).nullable().catch(null),
  }),
  students: z
    .array(
      z.object({
        name: z.string().trim().max(60).refine(okName, "Each student needs a name."),
        email: z.string().trim().max(254).refine(okEmail, "Each student needs an email."),
      })
    )
    .min(1)
    .max(ORDER_STUDENTS_MAX),
  hours: z
    .number({ error: "Type a whole number of hours." })
    .int("Type a whole number of hours.")
    .min(1, "Type a whole number of hours.")
    .max(ORDER_HOURS_MAX, `At most ${ORDER_HOURS_MAX} hours.`),
  off: z
    .union([
      z.object({ percent: z.number().int().min(1).max(99) }).strict(),
      z.object({ cents: z.number().int().positive() }).strict(),
    ])
    .nullable(),
  first: z.object({ day: z.iso.date(), time: z.string().regex(/^\d{2}:\d{2}$/) }).nullable(),
});
export type NewLinkForm = z.input<typeof NEW>;

async function asAdmin(work: () => Promise<LinkResult>): Promise<LinkResult> {
  try {
    await requireAdmin();
    return await work();
  } catch (e) {
    if (e instanceof AdminRequiredError) return { ok: false, error: "Admins only." };
    console.error("[crm] payment link", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't go through. Try again." };
  }
}

export async function makePaymentLink(input: NewLinkForm): Promise<LinkResult> {
  return asAdmin(async () => {
    const parsed = NEW.safeParse(input);
    if (!parsed.success)
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
    const n = parsed.data;
    const emails = n.students.map((s) => s.email.toLowerCase());
    if (new Set(emails).size < emails.length)
      return { ok: false, error: "Each student needs their own email." };
    if (emails.includes(n.payer.email.toLowerCase()))
      return { ok: false, error: "The student's email can't be the parent's." };
    if (n.students.length > n.hours)
      return { ok: false, error: "There are more students than hours." };
    const first = n.first ? centralMoment(n.first.day, n.first.time) : null;
    if (n.first && (first === null || first < Date.now()))
      return { ok: false, error: "The first session has to be ahead." };
    const made = await makeLink({ ...n, firstSession: first });
    return made ? { ok: true } : { ok: false, error: "That discount leaves nothing to pay." };
  });
}

const open = async (id: string): Promise<Order | null> => {
  const o = z.uuid().safeParse(id).success ? await orderById(id) : null;
  return o?.made_for === "link" && !o.paid_checkout && !linkOver(o) ? o : null;
};

export async function endPaymentLink(id: string): Promise<LinkResult> {
  return asAdmin(async () => {
    const o = await open(id);
    if (!o) return { ok: false, error: "This link is already off or paid." };
    // nobody can finish a page left open: Stripe refuses a checkout that was closed. One it will not close was
    // closed before, or was just paid: then the link stays, and settles as any payment does
    for (const checkout of [o.checkout_id, o.tap_id]) {
      if (!checkout) continue;
      try {
        await stripe.checkout.sessions.expire(checkout);
      } catch {
        const now = await stripe.checkout.sessions.retrieve(checkout, {
          expand: ["payment_intent"],
        });
        if (now.status === "complete" && !bankFailed(now))
          return {
            ok: false,
            error: "A payment is already on its way, so this link can't be turned off.",
          };
        if (now.status === "open") throw new Error("Stripe did not close the checkout");
      }
    }
    const off = await changeUnpaid(id, { canceled_at: new Date().toISOString() });
    return off ? { ok: true } : { ok: false, error: "It was just paid." };
  });
}

export async function mailPaymentLink(id: string): Promise<LinkResult> {
  return asAdmin(async () => {
    const o = await open(id);
    if (!o) return { ok: false, error: "This link is already off or paid." };
    const sent = await mailLink(o, await zoneOfFamily(o.payer_email).catch(() => ""));
    return sent ? { ok: true } : { ok: false, error: "The email didn't go out. Copy the link." };
  });
}
