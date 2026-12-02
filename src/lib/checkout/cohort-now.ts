import "server-only";
/*
 * Whether a student is on the Cohort now (founder, 2026-12-02: "Cohort students cannot buy one-on-one
 * hours"). The screens that offer Private hours and every server step that sells them ask this one
 * function, so the offer and the refusal always agree.
 *
 * On the Cohort now:
 * - the Cohort plan is in force (getPlan);
 * - or paused for a failed installment: a Cohort grant revoked by the pause (billing/stripe-events.ts
 *   setCohortPaused), with no refund recorded for the student, while the purchase would still count
 *   (until the SAT date on the profile, purchase-access.ts);
 * - or a seat reserved and paid (paid, clearing, placed) for a cohort that has not ended, a cohort
 *   not yet started included; a seat with no settled cohort counts too;
 * - or a class membership (left_at empty) in a cohort that has not ended.
 * Not on it: a refunded seat (its grant revoked and a refund recorded; its reservation cancelled), a
 * cohort whose dates have passed, or a membership in a finished cohort (nothing closes those).
 */
import { getPlan } from "@/lib/plans";
import { isPurchaseAccessOpen } from "@/lib/plans/purchase-access";
import { MARCH_PROGRAM, NEXT_PROGRAMS } from "@/lib/marketing/offer";
import { createAdminClient } from "@/lib/supabase/server";

/** An environment without SITE_PASSWORD: getPlan reads only what was paid or granted. */
const PAID_ONLY = {} as const;
const SEAT_HELD = ["paid", "clearing", "placed"];
const DAY = 864e5;

/** Each program's last day: its start plus its weeks (offer.ts). */
const PROGRAM_ENDS: ReadonlyMap<string, string> = new Map(
  [MARCH_PROGRAM, ...NEXT_PROGRAMS].map((p) => [
    p.id,
    new Date(Date.parse(`${p.startDate}T00:00:00Z`) + MARCH_PROGRAM.weeks * 7 * DAY)
      .toISOString()
      .slice(0, 10),
  ])
);

type Read<T> = { data: T | null; error: { message: string } | null };
const must = <T>(r: Read<T>, what: string): T | null => {
  if (r.error) throw new Error(`${what} could not be read: ${r.error.message}`);
  return r.data;
};

/** A cohort that has finished: closed or archived by an admin, marked completed, or its SAT past. */
export function cohortEnded(
  c: {
    status?: string | null;
    sat_date?: string | null;
    ended_at?: string | null;
    archived_at?: string | null;
  },
  today: string
): boolean {
  return (
    !!c.ended_at ||
    !!c.archived_at ||
    c.status === "completed" ||
    (!!c.sat_date && c.sat_date.slice(0, 10) < today)
  );
}

/** A reserved seat's cohort has ended: its program's last day has passed. A seat for a cohort not yet
 *  settled ("undecided", or one this code does not know) has not. */
export function programEnded(programId: string | null, today: string): boolean {
  const end = programId ? PROGRAM_ENDS.get(programId) : undefined;
  return !!end && end < today;
}

/** True while the student is on the Cohort (see the top of this file). Throws when something cannot be
 *  read, so a package is never sold to a seat by mistake and the webhook retries. */
export async function holdsCohort(studentClerkId: string, now = new Date()): Promise<boolean> {
  const plan = await getPlan(studentClerkId, undefined, undefined, PAID_ONLY);
  if (plan.planIds.includes("cohort")) return true;
  const today = now.toISOString().slice(0, 10);
  const db = createAdminClient();
  const [user, seats, revoked] = await Promise.all([
    db.from("users").select("id, sat_test_date").eq("clerk_id", studentClerkId).maybeSingle(),
    db
      .from("seat_reservations")
      .select("program_id")
      .eq("clerk_user_id", studentClerkId)
      .in("status", SEAT_HELD),
    db
      .from("plan_grants")
      .select("created_at")
      .eq("user_id", studentClerkId)
      .eq("plan_id", "cohort")
      .not("revoked_at", "is", null),
  ]);
  const seatRows = (must(seats as Read<{ program_id: string | null }[]>, "seat reservations") ??
    []) as { program_id: string | null }[];
  if (seatRows.some((s) => !programEnded(s.program_id, today))) return true;
  const me = must(user as Read<{ id: string; sat_test_date: string | null }>, "the account");
  if (!me?.id) return false;
  const paused = (must(revoked as Read<{ created_at: string }[]>, "Cohort grants") ?? []) as {
    created_at: string;
  }[];
  if (paused.length) {
    const sat = me.sat_test_date ? me.sat_test_date.slice(0, 10) : null;
    if (isPurchaseAccessOpen(sat, now)) {
      const first = paused.map((g) => g.created_at).sort()[0];
      const refunds = must(
        (await db
          .from("refunds")
          .select("id")
          .eq("user_id", me.id)
          .gte("issued_at", first)
          .limit(1)) as Read<{ id: string }[]>,
        "refunds"
      );
      // revoked with no refund: paused for an installment, still on the Cohort
      if (!(refunds ?? []).length) return true;
    }
  }
  const members = must(
    (await db
      .from("cohort_members")
      .select(
        "cohort_id, cohort:cohorts!cohort_members_cohort_id_fkey (status, sat_date, ended_at, archived_at)"
      )
      .eq("user_id", me.id)
      .is("left_at", null)) as Read<{ cohort: unknown }[]>,
    "class membership"
  );
  return (members ?? []).some((m) => {
    const c = (Array.isArray(m.cohort) ? m.cohort[0] : m.cohort) as
      | Parameters<typeof cohortEnded>[0]
      | null;
    return !c || !cohortEnded(c, today);
  });
}

/** The same answer for a page that only shows or hides the offer, kept a minute per student so a
 *  parent's portal does not ask it again on every load. The server steps that sell ask afresh. */
const KEEP_MS = 60_000;
const kept = new Map<string, { at: number; on: Promise<boolean> }>();
export function holdsCohortCached(studentClerkId: string): Promise<boolean> {
  const hit = kept.get(studentClerkId);
  if (hit && Date.now() - hit.at < KEEP_MS) return hit.on;
  if (kept.size > 1000) kept.clear();
  const on = holdsCohort(studentClerkId);
  kept.set(studentClerkId, { at: Date.now(), on });
  on.catch(() => kept.delete(studentClerkId));
  return on;
}
