// ============================================================
// Reads the raw rows for /admin/revenue from Supabase: what the
// Stripe webhook writes (subscriptions, plan_grants purchases,
// refunds), plus bookings, schools, the Free count and the MRR
// snapshots. Server only (service-role client). Made-up accounts are
// left out of all of it (./made-up.ts).
//
// Whether a Cohort seat was paid in full or on the deposit plan, and which class it is in, are
// read from its reservation. A seat with none (given by hand) stays not recorded.
// ============================================================

import "server-only";
import { NOT_ERASED } from "@/lib/account/erased";
import { COHORT_PAYMENT_OPTIONS } from "@/lib/integrations/stripe/cohort-installments";
import { untypedAdmin } from "@/lib/school/db";
import { createAdminClient } from "@/lib/supabase/server";
import { ReadFailed, readAll } from "@/lib/db/read-all";
import { packFor, shares } from "@/lib/private-orders/price";
import { REAL_SIGN_IN, readMadeUp } from "./made-up";
import { ONE_TIME_PLANS, isOneTimePlan } from "./economics";
import type { RawPurchase, RawRefund, RawSub } from "./ledger";
import type { RawBooking, RawSchool, RevenueInput } from "./metrics";

const DAY = 86_400_000;

type SubRow = {
  user_id: string;
  plan_id: string;
  billing_term: string;
  status: string;
  created_at: string;
  canceled_at: string | null;
  trial_end: string | null;
};
type GrantRow = {
  user_id: string;
  plan_id: string;
  source: string;
  source_ref: string | null;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  /** Paid for a Private package of its own size or price; else the plan's own price. */
  paid_cents: number | null;
};
/** Private hours bought before every student has an account (src/lib/private-orders). */
type OrderRow = {
  pack: string | null;
  hours: number;
  paid_checkout: string | null;
  paid_cents: number | null;
  paid_at: string;
  refunded_at: string | null;
  students:
    | { id: string; place: number; user_id: string | null; joined_at: string | null }[]
    | null;
};
type SeatRow = {
  id: string;
  stripe_checkout_session_id: string | null;
  program_id: string | null;
  payment_option: string | null;
  paid_at: string | null;
};
type RefundRow = {
  user_id: string | null;
  amount_cents: number;
  issued_at: string;
  reason: string | null;
};
type BookingRow = {
  plan_tier: string;
  tutor_id: string;
  student_id: string;
  duration_minutes: number | null;
  scheduled_start: string;
};
type SchoolRow = { id: string; name: string; free_until: string; billing_status: string };

type UserRow = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
};

const fullName = (u: UserRow | undefined) =>
  u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email : null;

/** Stripe sends a refund's event for up to three days, so a purchase it takes back ends within this. */
const REFUND_LAG = 4 * DAY;

/**
 * What a purchase that was taken back had been refunded, in cents; null when no refund took it back. The
 * refunds table does not name the purchase: a full refund ends it as the refund is recorded
 * (billing/stripe-events.ts), so it is the refund just before. The student's own refunds since they
 * bought are added up (a refund can be made in parts), never past the plan's price; a seat reserved on
 * the site has refunds with no account, and takes the nearest one.
 */
export function refundedFor(
  g: { plan_id: string; created_at: string; revoked_at: string | null; paid_cents?: number | null },
  userId: string | null,
  refunds: readonly RefundRow[]
): number | null {
  if (!isOneTimePlan(g.plan_id) || !g.revoked_at) return null;
  const ended = Date.parse(g.revoked_at);
  const since = refunds
    .filter((r) => {
      const at = Date.parse(r.issued_at);
      return at >= Date.parse(g.created_at) && at <= ended;
    })
    .sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at));
  const near = (r: RefundRow | undefined) => !!r && ended - Date.parse(r.issued_at) <= REFUND_LAG;
  const own = since.filter((r) => userId !== null && r.user_id === userId);
  const nameless = since.filter((r) => r.user_id === null);
  const cents = near(own[0])
    ? own.reduce((n, r) => n + r.amount_cents, 0)
    : near(nameless[0])
      ? nameless[0].amount_cents
      : null;
  return cents === null
    ? null
    : Math.min(cents, g.paid_cents ?? ONE_TIME_PLANS[g.plan_id].price * 100);
}

export async function loadRevenueInput(now: number): Promise<RevenueInput> {
  const db = createAdminClient();
  // schools and school_seats are not in the generated types yet.
  const schoolDb = untypedAdmin();
  const nowIso = new Date(now).toISOString();
  const since = new Date(now - 400 * DAY).toISOString();

  // Every list is read in full (readAll pages past Supabase's 1,000-row cap) and a failed read throws
  // ReadFailed, so the pages say the money could not be read instead of showing $0.
  const [
    isMadeUp,
    allSubs,
    allGrants,
    paidSeats,
    allRefunds,
    allBookings,
    snapsRes,
    schoolRows,
    seatRows,
    students,
    orderRows,
  ] = await Promise.all([
    readMadeUp(db),
    readAll<SubRow>((f, t) =>
      db
        .from("subscriptions")
        .select("id, user_id, plan_id, billing_term, status, created_at, canceled_at, trial_end")
        .order("id")
        .range(f, t)
    ),
    readAll<GrantRow>((f, t) =>
      db
        .from("plan_grants")
        .select(
          "id, user_id, plan_id, source, source_ref, created_at, expires_at, revoked_at, paid_cents"
        )
        // one taken back still counts as a sale when it was refunded (refundedCents, below)
        .or("revoked_at.is.null,source.eq.purchase")
        .order("id")
        .range(f, t)
    ),
    readAll<SeatRow>((f, t) =>
      db
        .from("seat_reservations")
        .select("id, stripe_checkout_session_id, program_id, payment_option, paid_at")
        .not("paid_at", "is", null)
        .order("id")
        .range(f, t)
    ),
    readAll<RefundRow>((f, t) =>
      db
        .from("refunds")
        .select("id, user_id, amount_cents, issued_at, reason")
        .order("id")
        .range(f, t)
    ),
    readAll<BookingRow>((f, t) =>
      db
        .from("bookings")
        .select("id, plan_tier, tutor_id, student_id, duration_minutes, scheduled_start, status")
        .gte("scheduled_start", since)
        .in("status", ["scheduled", "completed"])
        .order("id")
        .range(f, t)
    ),
    db
      .from("revenue_snapshots")
      .select("captured_at, mrr_cents")
      .order("captured_at", { ascending: false })
      .limit(400),
    readAll<SchoolRow>((f, t) =>
      schoolDb
        .from("schools")
        .select("id, name, free_until, billing_status")
        .order("id")
        .range(f, t)
    ),
    readAll<{ school_id: string }>((f, t) =>
      schoolDb
        .from("school_seats")
        .select("id, school_id")
        .is("removed_at", null)
        .order("id")
        .range(f, t)
    ),
    readAll<{ id: string; clerk_id: string }>((f, t) =>
      db
        .from("users")
        .select("id, clerk_id")
        .eq("role", "student")
        .like(...REAL_SIGN_IN)
        .not(...NOT_ERASED)
        .order("id")
        .range(f, t)
    ),
    // the table is not in the generated types yet
    readAll<OrderRow>((f, t) =>
      schoolDb
        .from("private_orders")
        .select(
          "id, pack, hours, paid_checkout, paid_cents, paid_at, refunded_at, students:private_order_students (id, place, user_id, joined_at)"
        )
        .not("paid_at", "is", null)
        .order("id")
        .range(f, t)
    ),
  ]);
  if (snapsRes.error) throw new ReadFailed(snapsRes.error.message);

  const subRows = allSubs.filter((s) => !isMadeUp(s.user_id));
  const realGrants = allGrants.filter((g) => !isMadeUp(g.user_id));
  const grants = realGrants.filter((g) => !g.revoked_at);
  const refundRows = allRefunds.filter((r) => !isMadeUp(r.user_id));
  const bookingRows = allBookings.filter((b) => !isMadeUp(b.student_id) && !isMadeUp(b.tutor_id));

  // Names: past-due subscribers (for the dunning list), tutors and booked students.
  const pastDue = subRows.filter((s) => s.status === "past_due").map((s) => s.user_id);
  const userIds = [...new Set(bookingRows.flatMap((b) => [b.tutor_id, b.student_id]))];
  const [byClerkRes, byIdRes] = await Promise.all([
    pastDue.length
      ? db
          .from("users")
          .select("id, clerk_id, first_name, last_name, email")
          .in("clerk_id", pastDue)
      : Promise.resolve({ data: [] }),
    userIds.length
      ? db.from("users").select("id, clerk_id, first_name, last_name, email").in("id", userIds)
      : Promise.resolve({ data: [] }),
  ]);
  const byClerk = new Map(((byClerkRes.data ?? []) as UserRow[]).map((u) => [u.clerk_id, u]));
  const byId = new Map(((byIdRes.data ?? []) as UserRow[]).map((u) => [u.id, u]));

  const subs: RawSub[] = subRows.map((s) => ({
    userId: s.user_id,
    planId: s.plan_id,
    term: s.billing_term,
    status: s.status,
    createdAt: s.created_at,
    canceledAt: s.canceled_at,
    trialEnd: s.trial_end,
    name: fullName(byClerk.get(s.user_id)),
    email: byClerk.get(s.user_id)?.email ?? null,
  }));

  const idOf = new Map(students.map((s) => [s.clerk_id, s.id]));
  // a seat's grant names its checkout, or the reservation when it had none (reserve/service.ts)
  const seatOf = new Map(
    paidSeats.flatMap((s) => [
      [`reservation:${s.id}`, s] as const,
      ...(s.stripe_checkout_session_id ? [[s.stripe_checkout_session_id, s] as const] : []),
    ])
  );
  const optionOf = (s: SeatRow | undefined) =>
    COHORT_PAYMENT_OPTIONS.find((o) => o === s?.payment_option) ?? null;
  const orderAt = new Map(orderRows.map((o) => [o.paid_checkout, o.paid_at]));
  const accountOf = new Map(students.map((s) => [s.id, s.clerk_id]));
  const has = new Set(realGrants.map((g) => `${g.source_ref}:${g.user_id}`));
  // paid, and still waiting for the student: the money is in all the same
  const waiting: RawPurchase[] = orderRows.flatMap((o) => {
    const each = [...(o.students ?? [])].sort((a, b) => a.place - b.place);
    // paid with no student named: one sale, of the whole
    const cents = shares(o.paid_cents ?? 0, each.length || 1);
    const sale = (id: string, paidCents: number): RawPurchase => ({
      userId: `waiting:${id}`,
      planId: o.pack ?? packFor(o.hours),
      createdAt: o.paid_at,
      expiresAt: o.refunded_at,
      payment: null,
      paidCents,
      ...(o.refunded_at ? { refundedCents: paidCents } : {}),
    });
    if (!each.length) return [sale(`${o.paid_checkout}`, cents[0])];
    return each.flatMap((s, i) =>
      s.joined_at || (s.user_id && has.has(`${o.paid_checkout}:${accountOf.get(s.user_id)}`))
        ? []
        : [sale(s.id, cents[i])]
    );
  });
  const bought: RawPurchase[] = realGrants
    .filter((g) => g.source === "purchase")
    .flatMap((g) => {
      const seat = g.plan_id === "cohort" && g.source_ref ? seatOf.get(g.source_ref) : undefined;
      const sale = {
        userId: g.user_id,
        planId: g.plan_id,
        // the day it was paid: a student may take up the seat, and its plan, days later
        createdAt: seat?.paid_at ?? orderAt.get(g.source_ref ?? "") ?? g.created_at,
        expiresAt: g.revoked_at ?? g.expires_at,
        payment: optionOf(seat),
        programId: seat?.program_id ?? null,
        ...(g.paid_cents != null ? { paidCents: g.paid_cents } : {}),
      };
      if (!g.revoked_at) return [sale];
      // taken back with no refund near: a Cohort paused for a failed installment, not a refunded sale
      const refundedCents = refundedFor(g, idOf.get(g.user_id) ?? null, refundRows);
      return refundedCents === null ? [] : [{ ...sale, refundedCents }];
    });

  const refunds: RawRefund[] = refundRows.map((r) => ({
    amountCents: r.amount_cents ?? 0,
    issuedAt: r.issued_at,
    reason: r.reason,
  }));

  const bookings: RawBooking[] = bookingRows.map((b) => ({
    tutorId: b.tutor_id,
    tutorName: fullName(byId.get(b.tutor_id)) ?? "Tutor",
    studentClerkId: byId.get(b.student_id)?.clerk_id ?? null,
    minutes: b.duration_minutes ?? 60,
    start: b.scheduled_start,
    isPrivate: b.plan_tier === "private" || b.plan_tier === "elite",
  }));

  const seatsBySchool = new Map<string, number>();
  for (const s of seatRows) {
    seatsBySchool.set(s.school_id, (seatsBySchool.get(s.school_id) ?? 0) + 1);
  }
  const schools: RawSchool[] = schoolRows
    .filter((s) => s.billing_status !== "canceled")
    .map((s) => ({
      name: s.name,
      freeUntil: s.free_until,
      billingStatus: s.billing_status,
      seats: seatsBySchool.get(s.id) ?? 0,
    }));

  // Free: students with no live subscription and no open grant of any kind.
  const open = (g: { expires_at: string | null }) => g.expires_at === null || g.expires_at > nowIso;
  const onAPlan = new Set<string>([
    ...subRows
      .filter((s) => ["active", "trialing", "past_due"].includes(s.status))
      .map((s) => s.user_id),
    ...grants.filter(open).map((g) => g.user_id),
  ]);
  const freeStudents = students.filter((s) => !onAPlan.has(s.clerk_id)).length;
  const sponsoredStudents = new Set(
    grants.filter((g) => g.source === "tutor-affiliate" && open(g)).map((g) => g.user_id)
  ).size;

  const snapshots = ((snapsRes.data ?? []) as Array<{ captured_at: string; mrr_cents: number }>)
    .map((s) => ({ capturedAt: s.captured_at, mrr: Math.round((s.mrr_cents ?? 0) / 100) }))
    .reverse();

  return {
    subs,
    purchases: [...bought, ...waiting],
    refunds,
    bookings,
    schools,
    freeStudents,
    sponsoredStudents,
    snapshots,
  };
}

/** loadRevenueInput, or null when a read failed: the pages then say the money could not be read
 *  rather than show $0. Any other error still throws. */
export async function loadRevenueOrNull(now: number): Promise<RevenueInput | null> {
  try {
    return await loadRevenueInput(now);
  } catch (err) {
    if (err instanceof ReadFailed) {
      console.error("[admin/money] a read failed", err.message);
      return null;
    }
    throw err;
  }
}
