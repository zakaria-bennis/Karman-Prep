import "server-only";
/*
 * Classes, "To place": every Cohort student waiting for the founder to put them in a class. Nothing
 * places a Cohort student by itself (onboarding does not): the founder does, from here.
 *
 * Listed:
 * - a paid seat reservation whose purchase still counts, the way the plan check counts it (resolve.ts
 *   with cohort-sat.ts): until the cohort's SAT is over (its program's SAT, or a class's; the saved SAT
 *   date only when neither is known), and not once the plan it wrote was revoked (a refund, a paused
 *   installment); whose student is in no class still running (an unclaimed seat stays listed until its
 *   SAT: it has no account to place yet);
 * - a Cohort plan with no seat reservation behind it (a signed-in checkout, an admin grant) whose
 *   student is in no class still running, counted the way the plan check counts it (resolve.ts): the
 *   grant has started, has not expired and is not revoked, and a purchase only until the SAT date on
 *   the profile (an admin grant has no such cutoff), whose student has not joined a Cohort class since
 *   that grant began (a finished student never comes back onto the list; one who buys or is granted
 *   the Cohort again for a retake does).
 * A membership whose class could not be read with it never counts as a place: the student is listed
 * (a failed read gives the dash instead).
 * Not listed: a Cohort paused for a missed installment (its grant is revoked until the payment comes
 * in; the founder hears of it as a billing alert, and placing them waits on the payment).
 *
 * Every read must succeed: on any error the list is null and the page shows a dash, never a wrong list.
 */
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { latestCohortSat, programSatDate } from "@/lib/plans/cohort-sat";
import { accessDateOf } from "@/lib/plans/access-date";
import { satDateMovesOf } from "@/lib/plans/sat-date-moves";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { isGrantCurrent } from "@/lib/plans/resolve";
import type { PlanGrant } from "@/lib/plans/plan-data";
import { tellApart } from "./apart";
import { bandOf } from "./classes";
import { adb, fullName } from "./db";
import { centralDay } from "@/lib/dates/test-day";

export interface ToPlace {
  id: string;
  who: string;
  parent: string | null;
  startScore: number | null;
  band: string | null;
  paidAt: string | null;
  userId: string | null;
  payment: string | null;
}

type Seat = {
  id: string;
  status: string;
  program_id: string | null;
  student_first_name: string | null;
  parent_name: string | null;
  parent_email: string | null;
  start_score: number | null;
  paid_at: string | null;
  clerk_user_id: string | null;
  payment_option: string | null;
  stripe_checkout_session_id: string | null;
};
type Grant = {
  id: string;
  user_id: string;
  source: string;
  created_at: string;
  starts_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  source_ref: string | null;
};
type User = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  sat_test_date: string | null;
};

/** Rows of a read that must succeed. */
async function strict<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const { data, error } = await query;
  if (error || !Array.isArray(data)) throw new Error("a To place read failed");
  return data as T[];
}

const lower = (e: string | null | undefined) => (e ?? "").trim().toLowerCase();

/** The waiting list, or null when any read failed (shown as a dash). */
export async function seatsToPlace(now = new Date()): Promise<ToPlace[] | null> {
  try {
    const db = adb();
    const [seats, grants] = await Promise.all([
      readAllCounted<Seat>((from, to, count) =>
        db
          .from("seat_reservations")
          .select(
            "id, status, program_id, student_first_name, parent_name, parent_email, start_score, paid_at, clerk_user_id, payment_option, stripe_checkout_session_id",
            count
          )
          .in("status", ["paid", "placed"])
          .order("paid_at")
          .order("id")
          .range(from, to)
      ),
      readAllCounted<Grant>((from, to, count) =>
        db
          .from("plan_grants")
          // revoked ones too: a seat whose plan was revoked (a refund) no longer counts
          .select(
            "id, user_id, source, created_at, starts_at, expires_at, revoked_at, source_ref",
            count
          )
          .eq("plan_id", "cohort")
          .order("created_at")
          .order("id")
          .range(from, to)
      ),
    ]);
    const clerks = [
      ...new Set([
        ...seats.map((s) => s.clerk_user_id).filter((c): c is string => !!c),
        ...grants.map((g) => g.user_id),
      ]),
    ];
    const users = await readByIds(clerks, (some) =>
      strict<User>(
        db
          .from("users")
          .select("id, clerk_id, first_name, last_name, email, sat_test_date")
          .in("clerk_id", some)
      )
    );
    const byClerk = new Map(users.map((u) => [u.clerk_id, u]));
    const members = await readByIds(
      users.map((u) => u.id),
      (some) =>
        strict<{
          user_id: string;
          joined_at: string | null;
          left_at: string | null;
          cohort: unknown;
        }>(
          db
            .from("cohort_members")
            .select(
              "user_id, joined_at, left_at, cohort:cohorts!cohort_members_cohort_id_fkey (tier, status, sat_date, ended_at, archived_at)"
            )
            .in("user_id", some)
        )
    );
    const moves = await satDateMovesOf(
      db,
      users.map((u) => u.clerk_id)
    );
    // the Central day, as the Cohort check counts it (src/lib/dates/test-day.ts)
    const today = centralDay(now);
    type Cohort = Parameters<typeof cohortEnded>[0] & { tier?: string | null };
    const cohortOf = (m: { cohort: unknown }) =>
      (Array.isArray(m.cohort) ? m.cohort[0] : m.cohort) as Cohort | null;
    // in a class still running now
    const placed = new Set(
      members
        .filter((m) => {
          if (m.left_at) return false;
          const c = cohortOf(m);
          return !!c && !cohortEnded(c, today);
        })
        .map((m) => m.user_id)
    );
    // when each student joined a Cohort class, running or finished: a grant is placed by a class
    // joined on or after it began (a retake's new grant is not placed by the last program's class)
    const joined = new Map<string, number[]>();
    for (const m of members) {
      const c = cohortOf(m);
      if (!c || c.tier !== "small_group") continue;
      const at = Date.parse(m.joined_at ?? "");
      if (!Number.isFinite(at)) continue;
      joined.set(m.user_id, [...(joined.get(m.user_id) ?? []), at]);
    }
    const placedSince = (userId: string, since: string) => {
      const start = Date.parse(since);
      return (joined.get(userId) ?? []).some((at) => !Number.isFinite(start) || at >= start);
    };
    const inClass = (clerk: string | null) => {
      const u = clerk ? byClerk.get(clerk) : undefined;
      return !!u && placed.has(u.id);
    };

    // the SAT a Cohort purchase ends with, as the plan check reads it (plans/resolve.ts, cohort-sat.ts):
    // its own seat's program SAT always, and its student's Cohort classes (left_at empty) still on sale
    // when it was bought (an old class never dates a Cohort bought again); else the date their access
    // follows (access-date.ts)
    const satDayOf = (u: User | undefined, ownPrograms: (string | null)[], since: string | null) =>
      latestCohortSat({
        own: ownPrograms.map(programSatDate),
        others: u
          ? members
              .filter((m) => m.user_id === u.id && !m.left_at)
              .map(cohortOf)
              .filter((c) => c?.tier === "small_group")
              .map((c) => c?.sat_date)
          : [],
        startsAt: since,
      }) ??
      (u
        ? accessDateOf({
            saved: u.sat_test_date,
            moves: moves.get(u.clerk_id) ?? [],
            since,
          }).day
        : null);
    const refOf = (s: Seat) =>
      [`reservation:${s.id}`, s.stripe_checkout_session_id].filter(Boolean);
    const isCurrent = (g: Grant) =>
      isGrantCurrent(
        { revokedAt: g.revoked_at, startsAt: g.starts_at, expiresAt: g.expires_at } as PlanGrant,
        now
      );
    /** A paid seat still counts: its SAT is not over, and the plan it wrote (if written) is current. */
    const seatCounts = (s: Seat) => {
      const u = s.clerk_user_id ? byClerk.get(s.clerk_user_id) : undefined;
      // a seat's purchase began when it was paid (unknown: every class counts, as for a plan)
      if (!isPurchaseAccessOpen(satDayOf(u, [s.program_id], s.paid_at), now)) return false;
      // matched by the seat's own reference: its own reservation first. On a checkout, a claimed seat
      // uses only the plan its own student holds (none yet means "not written yet", so a sibling's
      // refunded plan never drops it); an unclaimed seat has no student yet, so any plan on its
      // checkout, whoever holds it (a refund still revokes the plan its checkout wrote)
      const byReservation = grants.filter((g) => g.source_ref === `reservation:${s.id}`);
      const byCheckout = grants.filter(
        (g) => !!s.stripe_checkout_session_id && g.source_ref === s.stripe_checkout_session_id
      );
      const own = byCheckout.filter((g) => !!s.clerk_user_id && g.user_id === s.clerk_user_id);
      const written = byReservation.length ? byReservation : s.clerk_user_id ? own : byCheckout;
      // a plan not written yet (the claim link writes it again) keeps a paid seat listed
      return written.length === 0 || written.some(isCurrent);
    };

    const fromSeats: ToPlace[] = seats
      .filter((s) => s.status === "paid" && seatCounts(s) && !inClass(s.clerk_user_id))
      .map((s) => {
        const u = s.clerk_user_id ? byClerk.get(s.clerk_user_id) : undefined;
        return {
          id: s.id,
          who: u ? fullName(u) : (s.student_first_name ?? "A student"),
          parent: s.parent_name ?? s.parent_email,
          // the score the family typed at registration: for grouping only, never the guarantee's start
          startScore: s.start_score,
          band: bandOf(s.start_score),
          paidAt: s.paid_at,
          userId: u?.id ?? null,
          payment: s.payment_option,
        };
      });

    // a reserved seat speaks for its student; an unclaimed one under the student's email and first
    // name too (a sibling on the parent's email is a different student). Only a seat that still
    // counts: an old refunded or ended seat must not hide a later signed-in purchase.
    const counting = seats.filter((s) => s.status === "paid" && seatCounts(s));
    const reserved = new Set(counting.map((s) => s.clerk_user_id).filter(Boolean));
    // a placed seat has had its class: the plan it wrote stays off the list. A later plan with no seat
    // behind it (a retake, an admin grant) is listed unless the student is in a class (placed,
    // placedSince below)
    const placedRefs = new Set(seats.filter((s) => s.status === "placed").flatMap(refOf));
    const unclaimed = new Set(
      counting
        .filter((s) => !s.clerk_user_id)
        .map((s) => `${lower(s.parent_email)}|${lower(s.student_first_name)}`)
    );
    const seen = new Set<string>();
    const fromGrants: ToPlace[] = [];
    for (const g of grants) {
      if (seen.has(g.user_id) || reserved.has(g.user_id)) continue;
      if (g.source_ref && placedRefs.has(g.source_ref)) continue;
      const u = byClerk.get(g.user_id);
      if (!u) continue;
      if (!isCurrent(g)) continue;
      const purchase = g.source === "purchase";
      const programs = seats
        .filter((s) => !!g.source_ref && refOf(s).includes(g.source_ref))
        .map((s) => s.program_id);
      if (purchase && !isPurchaseAccessOpen(satDayOf(u, programs, g.starts_at), now)) continue;
      if (placed.has(u.id) || placedSince(u.id, g.starts_at)) continue;
      if (u.email && unclaimed.has(`${lower(u.email)}|${lower(u.first_name)}`)) continue;
      seen.add(g.user_id);
      fromGrants.push({
        id: `grant:${g.id}`,
        who: fullName(u),
        parent: null,
        startScore: null,
        band: null,
        paidAt: purchase ? g.created_at : null,
        userId: u.id,
        payment: g.source,
      });
    }
    // two of one name: placed by mistake, the wrong one is emailed
    const all = [...fromSeats, ...fromGrants];
    const emails = new Map(users.map((u) => [u.id, u.email]));
    const asked = new Map(seats.map((s) => [s.id, s.parent_email]));
    const named = tellApart(
      all.map((s) => ({ name: s.who, email: emails.get(s.userId ?? "") ?? asked.get(s.id) })),
      (s) => s.email
    );
    return all.map((s, i) => ({ ...s, who: named[i].name }));
  } catch (error) {
    console.error("[admin] To place could not be read:", error);
    return null;
  }
}
