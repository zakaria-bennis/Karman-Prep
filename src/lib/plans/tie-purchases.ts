import "server-only";
/*
 * A purchase that follows the student's saved SAT date with no end of its own is given one the moment
 * a date still ahead is saved (review, 2026-12-16). Without it, such a package would follow the next
 * date forever once My SAT rolls one date to the next (src/lib/student/sat-dates.ts). It covers:
 * - a Private package with no end: bought with no date, paid after its SAT day began (a late bank
 *   payment), or whose date could not be read at payment (recordPurchaseGrant in resolve.ts);
 * - a Cohort with no SAT of its own known (cohort-sat.ts, cohortSatFor), which follows the saved
 *   date too.
 * The end written is that SAT day's end everywhere (purchase-access.ts). A package that already has
 * an end keeps it. Packages bought before this change are tied once by a separate fill that needs
 * the founder's yes (in PR 647's text). Called by the one writer of the date (save-sat-date.ts).
 */
import { untypedAdmin } from "@/lib/school/db";
import { cohortSatFor } from "./cohort-sat";
import { purchaseAccessEndsAt } from "./purchase-access";
import { supabasePlanDataSource } from "./supabase-source";

interface OpenGrant {
  id: string;
  plan_id: string;
  source_ref: string | null;
  starts_at: string | null;
}

/** Ties this student's open-ended packages to the SAT `day` (YYYY-MM-DD, still ahead). Returns the
 *  ids it tied. Throws on a failed read or write: the caller logs it, and the next save tries again. */
export async function tieOpenPurchases(clerkId: string, day: string): Promise<string[]> {
  const db = untypedAdmin();
  const { data, error } = await db
    .from("plan_grants")
    .select("id, plan_id, source_ref, starts_at")
    .eq("user_id", clerkId)
    .eq("source", "purchase")
    .is("revoked_at", null)
    .is("expires_at", null);
  if (error) throw error;
  const open = (data ?? []) as OpenGrant[];
  if (!open.length) return [];
  const cohorts = open.filter((g) => g.plan_id === "cohort");
  const refs = cohorts.map((g) => g.source_ref).filter((r): r is string => !!r);
  const sats = cohorts.length
    ? await supabasePlanDataSource().cohortSats(clerkId, refs)
    : { classDays: [], seatDays: {} };
  const ids = open
    .filter(
      (g) =>
        g.plan_id !== "cohort" ||
        cohortSatFor(sats, { startsAt: g.starts_at, sourceRef: g.source_ref }) === null
    )
    .map((g) => g.id);
  if (!ids.length) return [];
  const { error: tieError } = await db
    .from("plan_grants")
    .update({ expires_at: purchaseAccessEndsAt(day) })
    .in("id", ids)
    .is("expires_at", null);
  if (tieError) throw tieError;
  return ids;
}
