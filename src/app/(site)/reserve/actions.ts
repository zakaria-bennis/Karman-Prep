"use server";

// The Reserve a seat form's calls, before and after payment. Each is checked again on the server
// (src/lib/reserve/schemas.ts). A reservation is made by an account (founder, 2026-11-25: nobody pays
// before they have one), so the calls that start one, fill it in or open its payment need the visitor
// signed in, and touch only that account's own reservation.
import { safeAuth } from "@/lib/auth/dev-auth";
import { reservingAccount } from "@/lib/reserve/buyer";
import { takeAsk } from "@/lib/question-ask/limit";
import { saveRegistration } from "@/lib/reserve/registration";
import { seatOpenSchema } from "@/lib/reserve/schemas";
import {
  checkoutReservation,
  saveDetails,
  startReservation,
  type ReserveResult,
} from "@/lib/reserve/service";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";
import { resolveEffectiveClerkId } from "@/lib/supabase/queries/admin";

/** The sign-in has run out, or was ended in another tab: the form sends them to sign in, and not to their connection. */
const nobody = async () =>
  (await safeAuth()).userId ? REFUSED : { ok: false as const, error: "signedOut" as const };
const REFUSED = { ok: false as const, error: "server" as const };

/** Why a step was refused, with the line for the ones the form has no words of its own for. */
const refused = (r: Extract<ReserveResult<unknown>, { ok: false }>) => ({
  ok: false as const,
  error: r.error,
  ...(r.error === "hours" ? { line: r.line } : {}),
});

/** The first step: keep the lead and tell the founder. A parent's email is their account's. */
export async function saveEmail(input: unknown) {
  const buyer = await reservingAccount();
  if (!buyer) return nobody();
  const result = await startReservation(input, buyer);
  return result.ok ? { ok: true as const, id: result.value.id } : refused(result);
}

/** The names step: add them to the saved reservation. */
export async function saveNames(input: unknown) {
  const buyer = await reservingAccount();
  if (!buyer) return nobody();
  const result = await saveDetails(input, buyer);
  return result.ok ? { ok: true as const } : refused(result);
}

/** The last step: add the cohort and the way of paying, and open our payment page. */
export async function payForSeat(input: unknown) {
  const buyer = await reservingAccount();
  if (!buyer) return nobody();
  // each payment opened is made at Stripe: one account cannot open a stream of them
  if (!(await withinLimit("form", buyer.clerkId))) return REFUSED;
  const result = await checkoutReservation(input, buyer);
  return result.ok ? { ok: true as const, url: result.value.url } : refused(result);
}

/** A student's own seat, sent to the parent whose email they gave: the parent pays from the link. "many": the
 *  day's are used up. One that did not go is not counted. */
export async function sendToParent(input: unknown): Promise<"sent" | "many" | "failed"> {
  const asked = seatOpenSchema.safeParse(input);
  const buyer = asked.success ? await reservingAccount() : null;
  // each press is an email: one account cannot send a stream of them
  if (!asked.success || !buyer || !(await withinLimit("form", buyer.clerkId))) return "failed";
  const taken = await takeAsk(`seat-parent:${buyer.clerkId}`, 5);
  if (!taken.ok) return taken.why === "limit" ? "many" : "failed";
  const { sendSeatToParent } = await import("@/lib/reserve/to-parent");
  const sent = await sendSeatToParent(asked.data.reservationId, buyer.clerkId).catch(
    (e: unknown) => {
      console.error("[reserve] the parent's email did not go", e);
      return false;
    }
  );
  if (!sent) await taken.giveBack();
  return sent ? "sent" : "failed";
}

/** Asked by the payment page as its pay button is pressed: whether this seat can still be paid for. The
 *  page may have been open since before Private hours were bought in another tab. It answers only those the
 *  page itself opens for; anyone else hears "no", whatever the seat. No reason is given here: the page
 *  loads again and says it. */
export async function seatStillOpen(input: unknown): Promise<boolean> {
  const asked = seatOpenSchema.safeParse(input);
  if (!asked.success) return false;
  const { userId } = await safeAuth();
  const clerkId = userId ? (await resolveEffectiveClerkId(userId)).clerkId : null;
  const { stillPayable } = await import("@/lib/reserve/hours-first");
  const { reservationId, parentToken, told } = asked.data;
  return stillPayable(reservationId, { clerkId, parentToken }, told);
}

/** On the payment page, the moment Stripe says the payment is made: mark the seat paid now, so the
 *  next screen never has to wait for Stripe's own message. */
export async function seatPaid(reservationId: string, session: string) {
  const id = typeof reservationId === "string" ? reservationId : "";
  const { paymentFor } = await import("@/lib/reserve/service");
  const pay = await paymentFor(id, typeof session === "string" ? session : "");
  // only how the payment stands: anything else the page says itself, to the family it opens for
  return { state: !pay || pay.state === "hours" ? ("open" as const) : pay.state };
}

/** Right after paying: the answers that get the student started. */
export async function saveStart(input: unknown) {
  // the seat's link is the key here, and every save emails the founder
  if (!(await withinLimit("form", await actionIp()))) return REFUSED;
  const result = await saveRegistration(input, (await safeAuth()).userId);
  return result.ok ? { ok: true as const } : { ok: false as const, error: result.error };
}
