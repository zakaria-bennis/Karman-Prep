// The four paid ways to do Karman, each with what it promises from a given starting score: the rows of the
// proposed home page's guarantee section (PlanPromise.tsx). Every number comes from offer.ts; the words are
// the page's own (src/app/(site)/preview/home-funnel/words.ts). Worked out on the server and handed to the
// page, so offer.ts stays out of the browser.
import {
  GUARANTEE,
  guaranteedGain,
  MARCH_PROGRAM,
  PRIVATE_PACKAGES,
  PRO_GUARANTEE,
  PRO_PLAN,
  type GuaranteePlanId,
} from "@/lib/marketing/offer";
import type { Deal } from "./promised";

export function deals(): Deal[] {
  const [small, large] = PRIVATE_PACKAGES;
  const taught = (id: GuaranteePlanId, name: string): Deal => ({
    id,
    name,
    bands: GUARANTEE.bands.map((b) => ({
      upTo: b.upTo,
      gain: guaranteedGain(b.upTo, GUARANTEE.trackOf[id]) ?? 0,
    })),
    above: "rises",
  });
  return [
    {
      id: "pro",
      name: PRO_PLAN.name,
      bands: PRO_GUARANTEE.bands.map((b) => ({ upTo: b.upTo, gain: b.gain })),
      above: "none",
    },
    taught("cohort", MARCH_PROGRAM.planName),
    taught(small.id, small.name),
    taught(large.id, large.name),
  ];
}
