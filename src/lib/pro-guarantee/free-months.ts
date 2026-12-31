import "server-only";
/* The free Pro a guarantee gives: from the day the plan they already have ends (today, when none is running),
 * since a free month beside paid time would be worth nothing. */
import { twice } from "@/lib/db/twice";
import { centralDay } from "@/lib/dates/test-day";
import { PRO_GUARANTEE } from "@/lib/marketing/offer";
import { getPlan, grantPlan } from "@/lib/plans";
import { requestPlanSource } from "@/lib/plans/request-source";
import { addDays } from "./rules";

/** When the Pro they pay for now runs out, or `now` when they pay for none. Throws when it cannot be read. */
export async function paidThrough(clerkId: string, now: Date): Promise<Date> {
  const plan = await twice(() => getPlan(clerkId, requestPlanSource(), now));
  const ends = plan.sources.flatMap((s) =>
    s.kind === "subscription" && s.planId === PRO_GUARANTEE.planId && s.endsAt
      ? [Date.parse(s.endsAt)]
      : []
  );
  return new Date(Math.max(now.getTime(), ...ends));
}

export const grantFreePro = (clerkId: string, sourceRef: string, months: number, from: Date) =>
  grantPlan({
    userId: clerkId,
    planId: "pro",
    source: "admin",
    sourceRef,
    startsAt: from.toISOString(),
    expiresAt: `${addDays(centralDay(from), months * 31)}T12:00:00.000Z`,
  });
