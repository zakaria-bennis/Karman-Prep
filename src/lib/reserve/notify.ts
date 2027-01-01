// What a reservation tells people by email: the founder at each step, the family once the seat is
// paid, the parent once the student's account is ready (their words: src/lib/mail/parent.ts). None of these ever throws: a failed email must not fail a reservation. Server only.
import { after } from "next/server";
import { FROM, resend } from "@/lib/integrations/resend/client";
import { GUARANTEE, MARCH_PROGRAM as MP, formatPrice } from "@/lib/marketing/offer";
import { captured } from "@/lib/mail/capture";
import { accountReady, seatReserved } from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import { cancelSeatWords, HOW_TO_CANCEL } from "@/lib/plans/cancel-words";
import { seatOpening } from "@/lib/plans/cohort-deposits";
import { opensWhen } from "@/lib/plans/opening-words";
import { UNDECIDED, allPrograms, satLabel } from "./programs";
import type { Reservation } from "./service";

export const appUrl = () => process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/** Emails go out once the visitor has their answer, so nobody watches a button while mail is sent
 *  (founder, 2026-11-25: paying must not sit on "Paying"). Outside a request (a test, a script) there
 *  is nothing to wait behind, so the work is simply done. */
export function later(work: () => Promise<unknown>): Promise<unknown> | void {
  try {
    after(work);
  } catch {
    return work();
  }
}

/** A plain-text note to the founder. Never throws: a failed email must not fail a reservation. */
export async function tellFounder(subject: string, lines: string[], replyTo?: string) {
  if (await captured(subject, lines).catch(() => false)) return;
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to || !process.env.RESEND_API_KEY) return;
  try {
    await resend.emails.send({ from: FROM, to, replyTo, subject, text: lines.join("\n") });
  } catch (e) {
    console.error("[reserve] founder email failed", e);
  }
}

/** "A1B2C3D4": the short reference a family can quote. */
export const referenceOf = (id: string) => id.slice(0, 8).toUpperCase();

export const describe = (r: Reservation) => [
  `Reference: ${referenceOf(r.id)}`,
  `Parent: ${r.parent_name ?? "not given yet"}`,
  `Email: ${r.parent_email}`,
  `Phone: ${r.parent_phone ?? "not given"}`,
  `Student: ${r.student_first_name ?? "not given yet"}`,
  `Filled in by: the ${r.filled_by}`,
  `SAT score typed at registration: ${r.start_score ?? "none (needs the placement test)"}`,
  `Cohort: ${r.program_id === UNDECIDED ? "NOT SURE of the SAT date: agree it with them" : (r.program_id ?? "not chosen yet")}`,
  `Paying: ${r.payment_option === "installments" ? "deposit and three payments" : r.payment_option === "full" ? "in full" : "not chosen yet"}`,
];

/** When a seat opens, in words; null when it is open now. */
const opensOf = (opening: Awaited<ReturnType<typeof seatOpening>>) =>
  opening.open ? null : opensWhen(opening);

/** The family's next steps, by email. `paid` is what Stripe really took today ("$895" with a promotion
 *  code), when it is known; `cancelRule`, that it was sold on the rule for canceling before class. */
export async function welcomeFamily(
  r: Reservation,
  paid: string | null = null,
  cancelRule = false
) {
  // their own cohort, named by its SAT and the week it starts, as on Reserve
  const cohort = allPrograms().find((p) => p.id === r.program_id);
  const parts = r.payment_option === "installments";
  try {
    const opening = await seatOpening(r.stripe_checkout_session_id);
    await sendMail(
      r.parent_email,
      seatReserved({
        student: r.student_first_name ?? "Your student",
        what: cohort
          ? `${MP.planName} for the ${cohort.sat} SAT, from the week of ${satLabel(cohort.startDate)}`
          : MP.planName,
        reference: referenceOf(r.id),
        paid: parts
          ? `${paid ?? formatPrice(MP.depositAmount)} deposit`
          : `${paid ?? formatPrice(MP.price)} in full`,
        later: parts
          ? `${MP.installments.count} payments of ${formatPrice(MP.installments.amount)}, every ${MP.installments.everyWeeks === 2 ? "two" : MP.installments.everyWeeks} weeks from the first class`
          : null,
        opens: opensOf(opening),
        cancel: cancelRule ? `${cancelSeatWords(opening, !parts)} ${HOW_TO_CANCEL}` : null,
        byStudent: r.filled_by === "student",
        startUrl: `${appUrl()}/reserve/welcome?r=${r.claim_token}`,
        portalUrl: `${appUrl()}/reserve/parent?p=${r.parent_token}`,
        claimEmail: GUARANTEE.claimEmail,
      })
    );
  } catch (e) {
    console.error("[reserve] family email failed", e);
  }
}

/** The buyer is told by email that the student's account is ready. Never fails the claim. */
export async function tellParents(r: Reservation) {
  try {
    await sendMail(
      r.parent_email,
      accountReady({
        student: r.student_first_name ?? "Your student",
        portalUrl: `${appUrl()}/reserve/parent?p=${r.parent_token}`,
        joinUrl: `${appUrl()}/join`,
        opens: opensOf(await seatOpening(r.stripe_checkout_session_id)),
      })
    );
  } catch (e) {
    console.error("[reserve] telling the parents failed", e);
  }
}
