import "server-only";
/*
 * Classes, "To place": every Cohort student waiting for the founder to put them in a class. Nothing
 * places a Cohort student by itself (onboarding does not): the founder does, from here.
 *
 * Listed:
 * - a paid seat reservation whose student is in no class still running (an unclaimed seat stays
 *   listed: it has no account to place yet);
 * - a Cohort plan with no seat reservation behind it (a signed-in checkout, an admin grant) whose
 *   student is in no class still running, counted the way the plan check counts it (resolve.ts): the
 *   grant has started, has not expired and is not revoked, and a purchase only until the SAT date on
 *   the profile (an admin grant has no such cutoff).
 * Not listed: a Cohort paused for a missed installment (its grant is revoked until the payment comes
 * in; the founder hears of it as a billing alert, and placing them waits on the payment).
 *
 * Every read must succeed: on any error the list is null and the page shows a dash, never a wrong list.
 */
import { cohortEnded } from "@/lib/checkout/cohort-ended";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { isGrantCurrent } from "@/lib/plans/resolve";
import type { PlanGrant } from "@/lib/plans/plan-data";
import { bandOf } from "./classes";
import { adb, fullName } from "./db";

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
  student_first_name: string | null;
  parent_name: string | null;
  parent_email: string | null;
  start_score: number | null;
  paid_at: string | null;
  clerk_user_id: string | null;
  payment_option: string | null;
};
type Grant = {
  id: string;
  user_id: string;
  source: string;
  created_at: string;
  starts_at: string;
  expires_at: string | null;
  revoked_at: string | null;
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
      strict<Seat>(
        db
          .from("seat_reservations")
          .select(
            "id, status, student_first_name, parent_name, parent_email, start_score, paid_at, clerk_user_id, payment_option"
          )
          .in("status", ["paid", "placed"])
          .order("paid_at")
      ),
      strict<Grant>(
        db
          .from("plan_grants")
          .select("id, user_id, source, created_at, starts_at, expires_at, revoked_at")
          .eq("plan_id", "cohort")
          .is("revoked_at", null)
          .order("created_at")
      ),
    ]);
    const clerks = [
      ...new Set([
        ...seats.map((s) => s.clerk_user_id).filter((c): c is string => !!c),
        ...grants.map((g) => g.user_id),
      ]),
    ];
    const users = clerks.length
      ? await strict<User>(
          db
            .from("users")
            .select("id, clerk_id, first_name, last_name, email, sat_test_date")
            .in("clerk_id", clerks)
        )
      : [];
    const byClerk = new Map(users.map((u) => [u.clerk_id, u]));
    const members = users.length
      ? await strict<{ user_id: string; cohort: unknown }>(
          db
            .from("cohort_members")
            .select(
              "user_id, cohort:cohorts!cohort_members_cohort_id_fkey (status, sat_date, ended_at, archived_at)"
            )
            .in(
              "user_id",
              users.map((u) => u.id)
            )
            .is("left_at", null)
        )
      : [];
    const today = now.toISOString().slice(0, 10);
    const placed = new Set(
      members
        .filter((m) => {
          const c = (Array.isArray(m.cohort) ? m.cohort[0] : m.cohort) as
            | Parameters<typeof cohortEnded>[0]
            | null;
          return !c || !cohortEnded(c, today);
        })
        .map((m) => m.user_id)
    );
    const inClass = (clerk: string | null) => {
      const u = clerk ? byClerk.get(clerk) : undefined;
      return !!u && placed.has(u.id);
    };

    const fromSeats: ToPlace[] = seats
      .filter((s) => s.status === "paid" && !inClass(s.clerk_user_id))
      .map((s) => {
        const u = s.clerk_user_id ? byClerk.get(s.clerk_user_id) : undefined;
        return {
          id: s.id,
          who: u ? fullName(u) : (s.student_first_name ?? "A student"),
          parent: s.parent_name ?? s.parent_email,
          startScore: s.start_score,
          band: bandOf(s.start_score),
          paidAt: s.paid_at,
          userId: u?.id ?? null,
          payment: s.payment_option,
        };
      });

    // a reserved seat speaks for its student; an unclaimed one under the student's email too
    const reserved = new Set(seats.map((s) => s.clerk_user_id).filter(Boolean));
    const unclaimed = new Set(
      seats.filter((s) => !s.clerk_user_id && s.status === "paid").map((s) => lower(s.parent_email))
    );
    const seen = new Set<string>();
    const fromGrants: ToPlace[] = [];
    for (const g of grants) {
      if (seen.has(g.user_id) || reserved.has(g.user_id)) continue;
      const u = byClerk.get(g.user_id);
      if (!u) continue;
      const current = isGrantCurrent(
        { revokedAt: g.revoked_at, startsAt: g.starts_at, expiresAt: g.expires_at } as PlanGrant,
        now
      );
      if (!current) continue;
      const purchase = g.source === "purchase";
      if (purchase && !isPurchaseAccessOpen(u.sat_test_date?.slice(0, 10) ?? null, now)) continue;
      if (placed.has(u.id) || (u.email && unclaimed.has(lower(u.email)))) continue;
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
    return [...fromSeats, ...fromGrants];
  } catch (error) {
    console.error("[admin] To place could not be read:", error);
    return null;
  }
}
