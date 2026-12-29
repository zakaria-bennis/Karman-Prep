import "server-only";
/*
 * Whether a student's live class is open to them: its sessions and Join links, recordings, class chat and class
 * homework. The one place that decides it. Being in the class is `cohort_members`; this is the seat behind it.
 *
 * A student an admin placed with no Cohort purchase on record has the class. A student who bought the Cohort
 * has it while one of their purchases stands (or an admin gave them the Cohort), so it follows the plan by
 * itself: a paused seat that is paid again is open on the next read. Nothing is written to the class.
 */
import { twice } from "@/lib/db/twice";
import { createAdminClient } from "@/lib/supabase/server";
import type { PlanDataSource, PlanGrant } from "./plan-data";
import { requestPlanSource } from "./request-source";

/** A class session kept as each student's own booking (`bookings.plan_tier`). */
export const CLASS_BOOKING = "small_group";

type SeatGrant = Pick<PlanGrant, "planId" | "source" | "expiresAt" | "revokedAt">;

/** No Cohort purchase was ever recorded: a refunded or paused one is still a purchase. */
const neverBought = (grants: readonly SeatGrant[]) =>
  !grants.some((g) => g.planId === "cohort" && g.source === "purchase");

/** The rule, from every grant the student was ever given, the revoked ones too. */
export function classSeatOpen(grants: readonly SeatGrant[], now: Date = new Date()): boolean {
  if (neverBought(grants)) return true;
  return grants.some(
    (g) =>
      g.planId === "cohort" &&
      g.revokedAt === null &&
      (g.source === "purchase" || !g.expiresAt || Date.parse(g.expiresAt) > now.getTime())
  );
}

/** The same for one student, by Clerk id. In a page it shares the plan's own read. Throws when the grants
 *  cannot be read, on two tries. */
export async function hasClassSeat(
  clerkId: string,
  source: PlanDataSource = requestPlanSource()
): Promise<boolean> {
  return classSeatOpen(await twice(() => (source.everyGrant ?? source.grants)(clerkId)));
}

/** Whether a student who is in a class was placed there by an admin, with no Cohort purchase on record. Shares
 *  the same read. Throws when the grants cannot be read, on two tries. */
export async function placedByHand(
  clerkId: string,
  source: PlanDataSource = requestPlanSource()
): Promise<boolean> {
  return neverBought(await twice(() => (source.everyGrant ?? source.grants)(clerkId)));
}

/** Of these students, by Clerk id, the ones whose class is not open now. Throws when that cannot be read. */
export async function closedClassSeats(clerkIds: readonly string[]): Promise<Set<string>> {
  const closed = new Set<string>();
  const ids = [...new Set(clerkIds)];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await createAdminClient()
      .from("plan_grants")
      .select("user_id, source, expires_at, revoked_at")
      .in("user_id", ids.slice(i, i + 100))
      .eq("plan_id", "cohort")
      .limit(1000);
    if (error) throw new Error(`Class seats could not be loaded: ${error.message}`);
    const held = new Map<string, SeatGrant[]>();
    for (const g of data ?? [])
      held.set(g.user_id, [
        ...(held.get(g.user_id) ?? []),
        {
          planId: "cohort",
          source: g.source as PlanGrant["source"],
          expiresAt: g.expires_at,
          revokedAt: g.revoked_at,
        },
      ]);
    for (const [id, grants] of held) if (!classSeatOpen(grants)) closed.add(id);
  }
  return closed;
}
