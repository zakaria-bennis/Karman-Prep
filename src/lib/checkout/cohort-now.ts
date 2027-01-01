import "server-only";
/*
 * Whether a student is on the Cohort now (founder, 2026-12-02: "Cohort students cannot buy one-on-one
 * hours"). The screens that offer Private hours and every server step that sells them ask this one
 * function, so the offer and the refusal always agree.
 *
 * On the Cohort now:
 * - the Cohort plan is in force (getPlan), or held with the deposit and not open yet (cohortOpens);
 * - or paused for a failed installment: a purchased Cohort grant revoked by the pause
 *   (billing/stripe-events.ts setCohortPaused) and not refunded, while the purchase would still count
 *   (until the Cohort's own SAT, cohort-sat.ts, or the SAT date on the profile when that is not
 *   known). "Refunded" is read from that grant's own checkout (billing/seat-refunded.ts): its seat reservation cancelled
 *   (stripe-events.ts removeCheckoutGrant), or money given back on its charge. Never from any refund of the student's (one Pro month is not the seat), and a
 *   comp an admin ended (source "admin") is not a pause;
 * - or a seat reserved and paid (paid, placed) for a cohort that has not ended, a cohort not yet
 *   started included; a seat with no settled cohort counts too. A seat not yet claimed by an account
 *   counts when the student made it, it was made under the student's email, or a connected parent made
 *   it for the student's first name (2027-01-01: a parent with a paid seat was sold hours for the same
 *   child, who had not opened the seat's link yet). So does a seat still
 *   "started" whose own checkout is finished but paid by bank and not arrived yet (Stripe is asked:
 *   the row says nothing until the money lands, reserve/service.ts confirmPaid);
 * - or a class membership (left_at empty) in a Cohort class (tier small_group) that has not ended.
 *   Only the founder places a student in one (admin, Classes), so the membership alone is the Cohort:
 *   it covers a hand placement with no grant and a seat paid by bank that is still clearing (the
 *   in-app Cohort checkout opens only after the placement). Classes of the retired seminar tier
 *   ("group") do not count.
 * Caught only at the claim, by the Cohort-over-Private alert (package-rules.ts): a seat paid through
 * a checkout other than the one on its row, or by a parent who is not connected or typed another name.
 * Not on it: a refunded seat (its grant revoked and its own payment given back in full, or its
 * reservation cancelled), a cohort whose dates have passed, a membership in a finished cohort (nothing
 * closes those), or a membership in a retired seminar ("group") class.
 */
import { getPlan, supabasePlanDataSource } from "@/lib/plans";
import { cohortSatFor, NO_COHORT_SATS } from "@/lib/plans/cohort-sat";
import { accessDateOf } from "@/lib/plans/access-date";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { createAdminClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/integrations/stripe/client";
import { exactly } from "@/lib/db/exact-email";
import { bankFailed, notAtStripe } from "@/lib/billing/rules";
import { seatRefund } from "@/lib/billing/seat-refunded";
import { alertUntilSent } from "@/lib/billing/alerts";
import { cohortEnded, programEnded } from "./cohort-ended";
import { centralDay } from "@/lib/dates/test-day";
import { sameStudent } from "@/lib/reserve/same-name";

export { programEnded };

/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
/** A seat's statuses once paid (seat_reservations' check: started, paid, placed, cancelled). */
const SEAT_HELD = ["paid", "placed"];
/** A bank payment arrives within days; a "started" seat older than this is not asked about. */
const CLEARING_DAYS = 30;
/** Stripe reads for clearing seats per check; more than this fails closed (throws). */
const CLEARING_MAX = 5;
/** The Cohort's classes in `cohorts.tier` (src/lib/scheduling/tiers.ts). */
const COHORT_TIER = "small_group";
const DAY = 864e5;

type Read<T> = { data: T | null; error: { message: string } | null };
const must = <T>(r: Read<T>, what: string): T | null => {
  if (r.error) throw new Error(`${what} could not be read: ${r.error.message}`);
  return r.data;
};

/** True while the student is on the Cohort (see the top of this file). Throws when something cannot be
 *  read, so a package is never sold to a seat by mistake and the webhook retries. */
export async function holdsCohort(studentClerkId: string, now = new Date()): Promise<boolean> {
  return onCohort(studentClerkId, now, false);
}

/** True while a Cohort seat the student paid for still counts: as holdsCohort, but a place the founder
 *  gave by hand (a class, a free plan) is not a purchase. A placed student who has not paid yet may
 *  still pay for the seat; one who has is not sold it twice. `besides`: a seat left out, the one
 *  being claimed, which is not a second one. */
export async function boughtCohort(
  studentClerkId: string,
  now = new Date(),
  besides?: string
): Promise<boolean> {
  return onCohort(studentClerkId, now, true, besides);
}

async function onCohort(
  studentClerkId: string,
  now: Date,
  paidFor: boolean,
  besides?: string
): Promise<boolean> {
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  if (plan.cohortOpens) return true;
  if (
    paidFor
      ? plan.sources.some((s) => s.planId === "cohort" && s.kind === "purchase")
      : plan.planIds.includes("cohort")
  )
    return true;
  // the calendar day in Central, the one clock for dates (src/lib/dates/test-day.ts)
  const today = centralDay(now);
  const db = createAdminClient();
  const [user, seats, revoked] = await Promise.all([
    db
      .from("users")
      .select("id, sat_test_date, email, first_name")
      .eq("clerk_id", studentClerkId)
      .maybeSingle(),
    db
      .from("seat_reservations")
      .select("program_id")
      .eq("clerk_user_id", studentClerkId)
      .in("status", SEAT_HELD),
    db
      .from("plan_grants")
      .select("source_ref, starts_at")
      .eq("user_id", studentClerkId)
      .eq("plan_id", "cohort")
      .eq("source", "purchase")
      .not("revoked_at", "is", null),
  ]);
  const seatRows = (must(seats as Read<{ program_id: string | null }[]>, "seat reservations") ??
    []) as { program_id: string | null }[];
  if (seatRows.some((s) => !programEnded(s.program_id, today))) return true;
  const me = must(
    user as Read<{ id: string; sat_test_date: string | null } & Pick<Me, "email" | "first_name">>,
    "the account"
  );
  type Paused = { source_ref: string | null; starts_at: string | null };
  const revokedRows = (must(revoked as Read<Paused[]>, "Cohort grants") ?? []) as Paused[];
  // with no account row yet, the seats made by this student still count
  if (await unclaimedSeat(studentClerkId, me, now, besides)) return true;
  if (!me?.id) {
    // a paused Cohort cannot be judged without the account (its SAT date): fail closed
    if (revokedRows.length) throw new Error("the account could not be found for a paused Cohort");
    return false;
  }
  if (revokedRows.length) {
    // each paused Cohort ends with its own SAT, like the plan (cohort-sat.ts, cohortSatFor); the date
    // access follows (access-date.ts) only when no cohort SAT of its own is known
    const refs = revokedRows.map((g) => g.source_ref).filter((r): r is string => !!r);
    const source = supabasePlanDataSource();
    const [sats, moves] = await Promise.all([
      refs.length ? source.cohortSats(studentClerkId, refs) : NO_COHORT_SATS,
      source.satDateMoves?.(studentClerkId) ?? [],
    ]);
    const saved = me.sat_test_date ? me.sat_test_date.slice(0, 10) : null;
    for (const g of revokedRows) {
      const sat =
        cohortSatFor(sats, { startsAt: g.starts_at, sourceRef: g.source_ref }) ??
        accessDateOf({ saved, moves, since: g.starts_at }).day;
      if (isPurchaseAccessOpen(sat, now) && g.source_ref && !(await seatRefund(g.source_ref)))
        return true; // paused, still on it
    }
  }
  if (paidFor) return false;
  const members = must(
    (await db
      .from("cohort_members")
      .select(
        "cohort_id, cohort:cohorts!cohort_members_cohort_id_fkey (tier, status, sat_date, ended_at, archived_at)"
      )
      .eq("user_id", me.id)
      .is("left_at", null)) as Read<{ cohort: unknown }[]>,
    "class membership"
  );
  return (members ?? []).some((m) => {
    const c = (Array.isArray(m.cohort) ? m.cohort[0] : m.cohort) as
      | (Parameters<typeof cohortEnded>[0] & { tier?: string | null })
      | null;
    if (!c) return true;
    return c.tier === COHORT_TIER && !cohortEnded(c, today);
  });
}

type SeatRow = {
  id: string;
  status: string;
  program_id: string | null;
  stripe_checkout_session_id: string | null;
  student_first_name?: string | null;
  payment_option?: string | null;
};
type Me = { id: string; email: string | null; first_name: string | null };
const SEAT =
  "id, status, program_id, stripe_checkout_session_id, student_first_name, payment_option";

/** The accounts of the parents connected to this student. */
async function parentsOf(studentId: string): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("parent_student_links")
    .select("parent:users!parent_student_links_parent_user_id_fkey (clerk_id)")
    .eq("student_user_id", studentId);
  if (error) throw new Error(`the connected parents could not be read: ${error.message}`);
  type P = { clerk_id: string | null };
  return ((data ?? []) as { parent: P | P[] | null }[]).flatMap((l) => {
    const p = Array.isArray(l.parent) ? l.parent[0] : l.parent;
    return p?.clerk_id ? [p.clerk_id] : [];
  });
}

/** A seat no account has claimed yet, made by the student (details.buyer), under the student's
 *  email or by a connected parent for the student's first name, for a cohort not ended: paid (paid, placed), or "started" with its bank payment on the way. */
async function unclaimedSeat(
  studentClerkId: string,
  me: Me | null,
  now: Date,
  besides?: string
): Promise<boolean> {
  const open = await unclaimedSeats(studentClerkId, me, now, besides);
  if (open.some((r) => r.status !== "started")) return true;
  return paidAtStripe(
    studentClerkId,
    open.filter((r) => r.status === "started"),
    centralDay(now)
  );
}

/** The paid seat waiting for this student to open its link, as its opening needs it. Null when there is none. */
export async function seatToClaim(
  studentClerkId: string,
  now = new Date()
): Promise<{ programId: string | null; full: boolean } | null> {
  const { data, error } = await createAdminClient()
    .from("users")
    .select("id, email, first_name")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (error) throw new Error(`the account could not be read: ${error.message}`);
  const seat = (await unclaimedSeats(studentClerkId, data as Me | null, now)).find(
    (r) => r.status !== "started"
  );
  return seat ? { programId: seat.program_id, full: seat.payment_option !== "installments" } : null;
}

async function unclaimedSeats(
  studentClerkId: string,
  me: Me | null,
  now: Date,
  besides?: string
): Promise<SeatRow[]> {
  const email = me?.email ?? null;
  const name = me?.first_name?.trim() || null;
  const parents = me && name ? await parentsOf(me.id) : [];
  // the calendar day in Central, the one clock for dates (src/lib/dates/test-day.ts)
  const today = centralDay(now);
  const db = createAdminClient();
  const since = new Date(now.getTime() - CLEARING_DAYS * DAY).toISOString();
  const held = () =>
    db.from("seat_reservations").select(SEAT).is("clerk_user_id", null).in("status", SEAT_HELD);
  const started = () =>
    db
      .from("seat_reservations")
      .select(SEAT)
      .is("clerk_user_id", null)
      .eq("status", "started")
      .not("stripe_checkout_session_id", "is", null)
      .gte("updated_at", since);
  const none = Promise.resolve({ data: [], error: null });
  const reads = await Promise.all([
    held().eq("details->>buyer", studentClerkId),
    email ? held().ilike("parent_email", exactly(email)) : none,
    started().eq("details->>buyer", studentClerkId),
    email ? started().ilike("parent_email", exactly(email)) : none,
    parents.length ? held().in("details->>buyer", parents) : none,
    parents.length ? started().in("details->>buyer", parents) : none,
  ]);
  const rows = reads
    .flatMap((r, i) =>
      ((must(r as Read<SeatRow[]>, "unclaimed seats") ?? []) as SeatRow[]).filter(
        // a parent's seat is for the child it names, not for a brother or sister
        (s) => i < 4 || sameStudent(s.student_first_name ?? null, name)
      )
    )
    .filter((s) => !besides || s.id !== besides);
  return rows.filter((r) => !programEnded(r.program_id, today));
}

/** A "started" seat whose own checkout is finished at Stripe: paid while the row has not caught up
 *  yet (the webhook a moment behind), or paid by bank with the money on its way (and not failed: a
 *  failed bank payment reopens the seat's payment, reserve/service.ts paymentFor). Asks Stripe; any
 *  error but an unknown checkout throws, so the check fails closed. */
async function paidAtStripe(
  studentClerkId: string,
  seats: SeatRow[],
  today: string
): Promise<boolean> {
  const ids = new Map<string, string>();
  for (const s of seats)
    if (s.stripe_checkout_session_id) ids.set(s.stripe_checkout_session_id, s.id);
  if (ids.size > CLEARING_MAX) {
    // the student is refused (fail closed): the founder hears of it, once a day per student
    await alertUntilSent(
      `cohort-check-blocked:${studentClerkId}:${today}`,
      "cohort-check-blocked",
      {
        subject: "Private hours refused: too many unfinished seat payments to check",
        lines: [
          `A student has ${ids.size} unfinished Cohort seat payments, more than the ${CLEARING_MAX} the Private hours check reads, so they are refused Private hours for now.`,
          "Cancel the seat reservations they no longer need, then they can buy again.",
          `Student ${studentClerkId}.`,
        ],
      }
    ).catch((e) => console.error("[cohort-now] blocked alert", e));
    throw new Error("too many unfinished seat payments to check");
  }
  for (const [sessionId, seatId] of ids) {
    const session = await stripe.checkout.sessions
      .retrieve(sessionId, { expand: ["payment_intent"] })
      .catch((e: unknown) => {
        if (notAtStripe(e)) return null;
        throw e;
      });
    if (!session || session.metadata?.reservationId !== seatId) continue;
    if (
      session.status === "complete" &&
      (session.payment_status !== "unpaid" || !bankFailed(session))
    )
      return true;
  }
  return false;
}

/** The same answer for a page that only shows or hides the offer, kept a minute per student so a
 *  parent's portal does not ask it again on every load. The server steps that sell ask afresh. Only finished
 *  answers are kept: a request on Cloudflare Workers must not await a read another one started. */
const KEEP_MS = 60_000;
const kept = new Map<string, { at: number; on: boolean }>();
export async function holdsCohortCached(studentClerkId: string): Promise<boolean> {
  const hit = kept.get(studentClerkId);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.on;
  const on = await holdsCohort(studentClerkId);
  if (kept.size > 1000) kept.clear();
  kept.set(studentClerkId, { at: Date.now(), on });
  return on;
}
