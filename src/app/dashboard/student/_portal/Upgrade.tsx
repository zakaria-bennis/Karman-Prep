"use client";

// What opens over the portal when a student reaches for Pro (founder, 2026-12-20): the free-trial
// offer (trial/TrialOffer.tsx). A locked thing opens it with its reason as the heading
// (`askUpgrade(why)`, upgradeStore.ts); the trial bar and the tour open it plain (`openTrialOffer`).
// Only a student who can be offered Pro sees it (offersPro: Free, or Pro from a school or a tutor).
import { offersPro, upgradeWords } from "@/lib/portal/locks";
import { Suspense, useState } from "react";
import { TrialOffer } from "./lazyTabs";
import { usePortalData } from "./portalData";
import { closeTrialOffer, useTrialOffer } from "./trial/offerStore";
import { closeUpgrade, useUpgrade } from "./upgradeStore";

export default function Upgrade() {
  const why = useUpgrade();
  const plain = useTrialOffer();
  const real = usePortalData();
  // the design page has no plan: it shows what Free would be offered
  const planId = real?.planId ?? "free";
  // "plan" is the bare ask (no reason to give): the offer's own heading says it
  const words = why && why !== "plan" ? upgradeWords(why, planId) : null;
  const open = (why !== null || plain !== null) && offersPro(planId);
  // its code is fetched after the page's own (lazyTabs.tsx); once opened it stays, to close as it opened
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  if (!opened) return null;
  return (
    <Suspense>
      <TrialOffer
        open={open}
        why={words}
        hadPlan={real?.hadPlan}
        cohortOpens={real?.cohortOpens}
        onClose={() => {
          closeUpgrade();
          closeTrialOffer();
        }}
      />
    </Suspense>
  );
}
