import "server-only";
/*
 * A package with no end of its own follows the student's saved SAT date (purchase-access.ts). When
 * that date has passed and is about to be replaced by another (the roll to the next chosen date, the
 * nightly job, a portal load, or the student's own save), the passed SAT becomes the end of every such
 * package that started before that SAT day began (review, 2026-12-16). Without this, a package sold
 * for December would follow the student to March once the date moved on.
 *
 * - While a date is still ahead nothing is tied: dates stay freely changeable, and moving the date
 *   back restores what moving it forward took, as on main.
 * - A package that started on or after the SAT day began (a late bank payment) is for the next SAT,
 *   by the sale rule (checkout/sale-window.ts), so it is left to follow the next date.
 * - A Cohort ends with its own SAT when one is known (cohort-sat.ts); only one with none is tied.
 * - A package that already has an end keeps it, so running this twice changes nothing.
 * Called by the one writer of the date (save-sat-date.ts) before it overwrites the passed date: if
 * this fails, the date is not overwritten, so neither half is done. Packages from before this change
 * are covered the same way, the first time their passed date is replaced.
 */
import { packageSaleEnds } from "@/lib/checkout/sale-window";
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

/** Ends, at the passed SAT `day` (YYYY-MM-DD), this student's packages that have no end and started
 *  before that SAT day began. Returns the ids it ended. Throws on a failed read or write. */
export async function tiePassedSat(clerkId: string, day: string): Promise<string[]> {
  const saleEnded = packageSaleEnds(day);
  if (!saleEnded) return [];
  const db = untypedAdmin();
  const { data, error } = await db
    .from("plan_grants")
    .select("id, plan_id, source_ref, starts_at")
    .eq("user_id", clerkId)
    .eq("source", "purchase")
    .is("revoked_at", null)
    .is("expires_at", null);
  if (error) throw error;
  const before = ((data ?? []) as OpenGrant[]).filter(
    (g) => !g.starts_at || Date.parse(g.starts_at) < saleEnded.getTime()
  );
  if (!before.length) return [];
  const cohorts = before.filter((g) => g.plan_id === "cohort");
  const sats = cohorts.length
    ? await supabasePlanDataSource().cohortSats(
        clerkId,
        cohorts.map((g) => g.source_ref).filter((r): r is string => !!r)
      )
    : { classDays: [], seatDays: {} };
  const ids = before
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
