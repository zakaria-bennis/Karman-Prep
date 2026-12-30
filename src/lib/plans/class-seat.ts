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

type BoughtGrant = SeatGrant & Pick<PlanGrant, "sourceRef">;

/** When the money for the Cohort went back, for a student whose class is closed because every Cohort they
 *  bought was refunded; null otherwise. A purchase paused for a failed installment, or held by an open
 *  dispute, is revoked too and is not a refund, and its grant keeps that earlier date when a refund follows.
 *  Throws when a purchase that decides it cannot be read. */
async function refundedAt(grants: readonly BoughtGrant[]): Promise<number | null> {
  if (classSeatOpen(grants)) return null;
  const bought = grants.filter((g) => g.planId === "cohort" && g.source === "purchase");
  // loaded only for a purchase that is off: it brings Stripe with it
  const { seatRefundCached } = await import("@/lib/billing/seat-refunded");
  const back = await Promise.allSettled(
    bought.map(async (g) => {
      const refund = g.sourceRef ? await seatRefundCached(g.sourceRef) : null;
      return refund && (refund.at ?? Date.parse(g.revokedAt ?? ""));
    })
  );
  // one that was not refunded settles it, whatever the others are
  if (back.some((r) => r.status === "fulfilled" && r.value === null)) return null;
  return Math.max(
    ...back.map((r) => {
      if (r.status === "rejected") throw r.reason;
      return r.value!;
    })
  );
}

/** The same for one student, by Clerk id: in a page it shares the plan's own read. */
export async function cohortRefunded(
  clerkId: string,
  source: PlanDataSource = requestPlanSource()
): Promise<boolean> {
  const grants = await twice(() => (source.everyGrant ?? source.grants)(clerkId));
  return (await refundedAt(grants)) !== null;
}

/** The student bought the Cohort and it is off for now, not refunded: an installment was not paid, or the
 *  payment is disputed. Throws when that cannot be read. */
export async function cohortPaused(
  clerkId: string,
  source: PlanDataSource = requestPlanSource()
): Promise<boolean> {
  const grants = await twice(() => (source.everyGrant ?? source.grants)(clerkId));
  return !classSeatOpen(grants) && (await refundedAt(grants)) === null;
}

/** Of these students, by Clerk id, the ones whose Cohort was refunded, and when the money went back: "unread"
 *  for one whose own purchase cannot be read. Throws when none of them can be. */
export async function refundedSeats(
  clerkIds: readonly string[]
): Promise<Map<string, number | "unread">> {
  const out = new Map<string, number | "unread">();
  const held = [...(await cohortGrants(clerkIds))];
  await Promise.all(
    held.map(async ([id, grants]) => {
      const at = await refundedAt(grants).catch((e: unknown) => {
        console.error("[class seat] a refund could not be read:", e);
        return "unread" as const;
      });
      if (at !== null) out.set(id, at);
    })
  );
  return out;
}

/** Of these students, by Clerk id, the ones whose class is not open now. Throws when that cannot be read. */
export async function closedClassSeats(clerkIds: readonly string[]): Promise<Set<string>> {
  const held = await cohortGrants(clerkIds);
  return new Set([...held].flatMap(([id, grants]) => (classSeatOpen(grants) ? [] : [id])));
}

/** Every Cohort grant these students were ever given, by Clerk id. */
async function cohortGrants(clerkIds: readonly string[]): Promise<Map<string, BoughtGrant[]>> {
  const held = new Map<string, BoughtGrant[]>();
  const ids = [...new Set(clerkIds)];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await createAdminClient()
      .from("plan_grants")
      .select("user_id, source, source_ref, expires_at, revoked_at")
      .in("user_id", ids.slice(i, i + 100))
      .eq("plan_id", "cohort")
      .limit(1000);
    if (error) throw new Error(`Class seats could not be loaded: ${error.message}`);
    for (const g of data ?? [])
      held.set(g.user_id, [
        ...(held.get(g.user_id) ?? []),
        {
          planId: "cohort",
          source: g.source as PlanGrant["source"],
          sourceRef: g.source_ref,
          expiresAt: g.expires_at,
          revokedAt: g.revoked_at,
        },
      ]);
  }
  return held;
}
