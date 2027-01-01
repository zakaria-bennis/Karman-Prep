import "server-only";
/*
 * The email after someone pays for Private hours or a Cohort on an account: what they bought, for whom, and what comes
 * next (founder, 2026-12-30: one shared email). A seat from Reserve has its own (reserve/notify.ts), and so does Pro
 * (welcome.ts). Once a payment, and never throws: the plan is saved whatever becomes of its email.
 */
import type Stripe from "stripe";
import { tutorOf } from "@/lib/chat/extras";
import { MARCH_PROGRAM, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { sendOnce } from "@/lib/mail/again";
import { bought } from "@/lib/mail/family-news";
import { name, userBy } from "@/lib/mail/money-kit";
import {
  CANCEL_PRIVATE,
  HOW_TO_CANCEL,
  cancelSeatWords,
  soldWithCancelRule,
} from "@/lib/plans/cancel-words";
import { seatOpening } from "@/lib/plans/cohort-deposits";
import { appUrl } from "@/lib/reserve/notify";
import { money } from "./alert-text";

const amountWords = (cents: number, installments: boolean) =>
  installments
    ? `${money(cents)} today, then ${MARCH_PROGRAM.installments.count} payments of ${money(MARCH_PROGRAM.installments.amount * 100)}`
    : money(cents);

async function tell(p: {
  /** The payment, for its key. */
  ref: string;
  /** Whose account it is on. */
  clerkId: string;
  /** The parent's account that paid, when one did. */
  buyerClerkId?: string | null;
  payerEmail: string | null;
  what: string;
  cohort: boolean;
  paid: string;
  cancel?: string | null;
}): Promise<void> {
  try {
    const [who, buyer] = await Promise.all([
      userBy(p.clerkId),
      p.buyerClerkId ? userBy(p.buyerClerkId) : null,
    ]);
    if (!who) return;
    const to = buyer?.email ?? p.payerEmail ?? who.email;
    if (!to) return;
    const own = !buyer && to.trim().toLowerCase() === who.email?.trim().toLowerCase();
    const student = name(who.first_name);
    const tutored = !p.cohort && !!(await tutorOf(who.id).catch(() => null));
    // a parent reads it in their own portal; a payer with no account reads what their student opens
    const page = buyer
      ? `/dashboard/parent?child=${who.id}&page=schedule`
      : `/dashboard/student?page=${p.cohort ? "homework" : "schedule"}`;
    const next = p.cohort
      ? `Next, ${own ? "take" : `${student} takes`} the placement exam, in the portal. It sets the starting score.`
      : tutored
        ? `Next, pick the times in Schedule. The sessions are with ${own ? "your" : "the same"} tutor.`
        : `Next, we choose ${own ? "your" : `${student}'s`} tutor. Then the times to book open in Schedule.`;
    const key = `bought:${p.ref}`;
    await sendOnce({
      id: "bought",
      key,
      userId: own ? who.id : (buyer?.id ?? null),
      to,
      mail: bought({
        student: own ? null : student,
        what: p.what,
        paid: p.paid,
        next,
        button: p.cohort ? "Open the portal" : "Open Schedule",
        url: `${appUrl()}${page}`,
        cancel: p.cancel,
      }),
    });
  } catch (e) {
    console.error("[billing] the email about a purchase was not sent", e);
  }
}

/** A package or a Cohort paid at checkout, on an account. */
export const tellBought = async (
  session: Stripe.Checkout.Session,
  planId: string,
  clerkId: string
) => {
  const cohort = planId === "cohort";
  const what = cohort
    ? `${MARCH_PROGRAM.weeks}-week Cohort`
    : PRIVATE_PACKAGES.find((p) => p.id === planId)?.name;
  if (!what) return;
  const parts = session.metadata?.term === "installments";
  // a purchase from before the rule keeps the words it was sold with: its email says nothing of it
  const cancel = !soldWithCancelRule(session.metadata)
    ? null
    : cohort
      ? cancelSeatWords(await seatOpening(session.id, new Date(), clerkId), !parts)
      : CANCEL_PRIVATE;
  return tell({
    ref: session.id,
    clerkId,
    buyerClerkId: session.metadata?.buyerId,
    payerEmail: session.customer_details?.email ?? null,
    what,
    cohort,
    paid: amountWords(session.amount_total ?? 0, parts),
    cancel: cancel && `${cancel} ${HOW_TO_CANCEL}`,
  });
};

/** Hours added from the Schedule. */
export const tellHoursBought = (p: {
  ref: string;
  clerkId: string;
  payerEmail: string | null;
  hours: number;
  cents: number;
}) =>
  tell({
    ref: p.ref,
    clerkId: p.clerkId,
    payerEmail: p.payerEmail,
    what: `${p.hours} Private ${p.hours === 1 ? "hour" : "hours"}`,
    cohort: false,
    paid: money(p.cents),
  });
