/*
 * The score guarantee as a parent sees it: the Cohort, Private 10 and Private 20 carry it. The target
 * depends on the starting score and on the plan (offer.ts, GUARANTEE; founder, 2026-11-09), and from a
 * start of 1460 there is none. The baseline is only ever the guarantee's official start
 * (src/lib/guarantee/official-start.ts: a placement exam or a score report that counts), never a
 * practice test; how the student is doing now is the latest predicted score.
 */
import { GUARANTEE, guaranteedGain, type GuaranteeTrack } from "@/lib/marketing/offer";

export interface GuaranteeStatus {
  plan: "Cohort" | "Private";
  baseline: number | null;
  target: number | null;
  /** Points the guarantee asks for; null before the official start, and when the start is too high. */
  needed: number | null;
  /** True when the starting score is at or above the point where no guarantee is sold. */
  none: boolean;
  /** The latest predicted score, always shown as a prediction: nothing here says the guarantee is met
   *  (only a real SAT score report can say that, in the claim flow). */
  predicted: number | null;
}

/** Private 10 carries the cohort's numbers; every other private plan carries the full ones. */
function trackOf(tier: string | null, plan: GuaranteeStatus["plan"]): GuaranteeTrack {
  return plan === "Cohort" || tier === "private-10" ? "cohort" : "private";
}

/** Plan names as stored before and after the pricing session's plan ids land. */
function guaranteedPlan(tier: string | null): GuaranteeStatus["plan"] | null {
  if (!tier) return null;
  if (["group", "small_group", "cohort"].includes(tier)) return "Cohort";
  if (["private", "private-10", "private-20", "elite"].includes(tier)) return "Private";
  return null;
}

export function guaranteeFor(
  tier: string | null,
  start: number | null,
  predicted: number | null
): GuaranteeStatus | null {
  const plan = guaranteedPlan(tier);
  if (!plan) return null;
  const baseline = start;
  if (baseline === null)
    return { plan, baseline: null, target: null, needed: null, none: false, predicted };
  const needed = guaranteedGain(baseline, trackOf(tier, plan));
  if (needed === null) return { plan, baseline, target: null, needed: null, none: true, predicted };
  return {
    plan,
    baseline,
    target: Math.min(GUARANTEE.topScore, baseline + needed),
    needed,
    none: false,
    predicted,
  };
}
