// The students whose score guarantee has no starting score yet: no placement exam taken and no score report sent.
// Their parents read on their own page that it is missing, so their tutor does not read "On track". Server only.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadOfficialStarts, startStanding } from "@/lib/guarantee/official-start";
import { isPromisePlan } from "@/lib/parent/promise";
import { getPlans } from "@/lib/plans/many";

/** By Clerk id. What cannot be read leaves them out: nothing is called missing on a guess. */
export async function noStartOf(
  db: SupabaseClient,
  clerkIds: readonly string[]
): Promise<Set<string>> {
  try {
    const plans = await getPlans([...clerkIds]);
    const promised = clerkIds.filter((id) => isPromisePlan(plans.get(id)?.planId ?? "free"));
    const starts = await loadOfficialStarts(db, promised);
    return new Set(promised.filter((id) => startStanding(starts.get(id)) === "none"));
  } catch (e) {
    console.error("[tutor portal] the starting scores could not be read:", e);
    return new Set();
  }
}
