import "server-only";
/*
 * Pay that waits although its record is made: the holds the site places by itself on a Private session's pay, and
 * takes off by itself. The admin's own hold (app/admin/money/pay-actions.ts) has no reason here, and is his alone.
 * Pay that has left is never touched: the admin is told instead. Pay a tutor is being paid at this moment is marked
 * too: it goes on if Stripe takes it, and waits on hold if it comes back (tutor/_portal/payout-actions.ts).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { outcomesOf } from "@/lib/attendance/read";
import { isClassBooking } from "./class-rules";
import type { HeldFor } from "./rules";

const must = <T>(r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

/** Still with Karman, or on its way and able to come back. */
const NOT_GONE = ["pending", "requested"];

/** Holds a Private session's pay while it is still with Karman. The admin's own hold stays his. */
export async function holdPay(
  d: SupabaseClient,
  sessionId: string | null,
  why: HeldFor
): Promise<void> {
  if (!sessionId) return;
  const held = d
    .from("sessions")
    .update({
      pay_held_at: new Date().toISOString(),
      pay_held_for: why,
      pay_approved_at: null,
      pay_approved_by_user_id: null,
    })
    .eq("id", sessionId)
    .is("cohort_id", null)
    .in("payout_status", NOT_GONE);
  must(
    await (why === "attendance"
      ? held.is("pay_held_at", null)
      : // a cancel or a move is what stands, whatever Zoom showed
        held.or("pay_held_at.is.null,pay_held_for.in.(attendance,moved)"))
  );
}

/** The session was held or missed after all: takes off the hold that waited on that, and no other. */
export async function releaseHold(d: SupabaseClient, sessionId: string | null): Promise<void> {
  if (!sessionId) return;
  must(
    await d
      .from("sessions")
      .update({ pay_held_at: null, pay_held_for: null })
      .eq("id", sessionId)
      .in("payout_status", NOT_GONE)
      .in("pay_held_for", ["attendance", "moved"])
  );
}

type Booked = {
  session_id: string | null;
  cohort_id: string | null;
  plan_tier: string;
  recap_email_sent: boolean | null;
  scheduled_start: string;
};
type Pay = { payout_status: string | null; payout_amount: number | string | null } | null;

/** The booking of a Private session, or null. */
async function privateBooking(d: SupabaseClient, id: string): Promise<Booked | null> {
  const b = must(
    await d
      .from("bookings")
      .select("session_id, cohort_id, plan_tier, recap_email_sent, scheduled_start")
      .eq("id", id)
      .maybeSingle()
  ) as Booked | null;
  return b && !isClassBooking(b) ? b : null;
}

const payOf = async (d: SupabaseClient, sessionId: string | null): Promise<Pay> =>
  sessionId
    ? (must(
        await d
          .from("sessions")
          .select("payout_status, payout_amount")
          .eq("id", sessionId)
          .maybeSingle()
      ) as Pay)
    : null;
/** Where pay that is no longer with Karman is: on its way to the tutor, or gone. Null while it has not left. */
export async function payLeft(
  d: SupabaseClient,
  sessionId: string | null
): Promise<"leaving" | "gone" | null> {
  const at = (await payOf(d, sessionId))?.payout_status;
  return at === "requested" ? "leaving" : at === "approved" || at === "paid" ? "gone" : null;
}
const isMade = (s: Pay) => !!s?.payout_status && s.payout_status !== "not_eligible";

/** Before a cancel or a move is written down: whether payAfter will have words for the admin. Throws when it cannot be
 *  read. */
export async function payToHold(
  d: SupabaseClient,
  bookingId: string,
  movedTo?: Date
): Promise<boolean> {
  if (movedTo && movedTo.getTime() <= Date.now()) return false;
  const b = await privateBooking(d, bookingId);
  return !!b && (!!b.recap_email_sent || isMade(await payOf(d, b.session_id)));
}

/**
 * After a Private session was canceled, or moved to a later time: holds the pay it has already, and says where that
 * pay stands, for the admin's email. Null when it has no pay and no status. Throws when it could not be held.
 * Ask it once the booking is marked: a status going out at the same moment looks at the booking last (holdUnheld).
 * `held`: this same cancel or move held it before, and what the admin did with it since stands.
 */
export async function payAfter(
  d: SupabaseClient,
  bookingId: string,
  why: "canceled" | "moved",
  held = false
): Promise<string | null> {
  const b = await privateBooking(d, bookingId);
  if (!b) return null;
  if (why === "moved" && Date.parse(b.scheduled_start) <= Date.now()) return null;
  if (!held) await holdPay(d, b.session_id, why);
  const s = await payOf(d, b.session_id);
  const made = isMade(s);
  if (!made && !b.recap_email_sent) return null;
  const before = b.recap_email_sent
    ? "The tutor had already sent a status for it."
    : "The tutor already had pay for it.";
  const pay =
    s?.payout_amount == null ? "The pay" : `The pay of $${Number(s.payout_amount).toFixed(2)}`;
  if (!made || s?.payout_status === "pending")
    return `${before} ${pay} is on hold. If the session was held, release it in Money, Tutor pay.`;
  if (s?.payout_status === "requested")
    return `${before} ${pay} is being paid out at this moment. Look in Money, Tutor pay: if it says Paid, settle it with the tutor. If it came back it is on hold there, and you get a second email.`;
  return `${before} ${pay} has already gone out, so it could not be held. Settle it with the tutor.`;
}

/** As long as the hourly look goes back for sessions nobody has decided (lib/attendance/decide.ts). */
const LOOKED_FOR_MS = 7 * 24 * 60 * 60_000;

/** Right after a status made the pay: it waits until Zoom's record shows the session was held (releaseHold), and the
 *  session may have been canceled or moved while it went out. Never throws: the status has gone. */
export async function holdUnheld(
  d: SupabaseClient,
  bookingId: string,
  sessionId: string | null
): Promise<void> {
  try {
    const decided = async () => (await outcomesOf(d, [bookingId], true)).get(bookingId);
    const outcome = await decided();
    const b = must(
      await d
        .from("bookings")
        .select("status, scheduled_start, scheduled_end")
        .eq("id", bookingId)
        .maybeSingle()
    ) as { status: string; scheduled_start: string; scheduled_end: string } | null;
    if (b?.status === "cancelled") await holdPay(d, sessionId, "canceled");
    else if (b && Date.parse(b.scheduled_start) > Date.now()) await holdPay(d, sessionId, "moved");
    else if (outcome === "unclear") await holdPay(d, sessionId, "attendance");
    else if (b && !outcome && Date.now() - Date.parse(b.scheduled_end) < LOOKED_FOR_MS) {
      await holdPay(d, sessionId, "attendance");
      // the hourly look may have found it held in between, before there was a hold to take off
      const now = await decided();
      if (now === "held" || now === "missed") await releaseHold(d, sessionId);
    }
  } catch (e) {
    console.error("[tutor-pay] the pay of a session was not held:", e);
  }
}
