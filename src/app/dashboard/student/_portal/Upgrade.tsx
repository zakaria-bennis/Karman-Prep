"use client";

// What opens over the portal when a student reaches for Pro (founder, 2026-12-20): the free-trial
// offer (trial/TrialOffer.tsx). A locked thing opens it with its reason as the heading
// (`askUpgrade(why)`, upgradeStore.ts); the trial bar and the tour open it plain (`openTrialOffer`).
// A student whose Pro waits for a failed payment goes to where it is paid instead.
// Only a student who can be offered Pro sees it (sellsPro). One whose school or tutor gives them Karman reads why the
// thing is locked, with nothing to buy (givenWords).
import { givenWords, giverOf, offersPro, upgradeWords } from "@/lib/portal/locks";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { settingsHref } from "@/lib/portal/settings-rules";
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
  const giver = giverOf(real);
  const limit = real?.access?.questionLimit ?? undefined;
  const words = giver
    ? givenWords(giver, why ?? (plain === "lock" ? "days" : "plan"), planId, limit)
    : why && why !== "plan"
      ? upgradeWords(why, planId, limit)
      : null;
  const asked = (why !== null || plain !== null) && offersPro(planId);
  const owes = asked && real?.proOverdue === true;
  const open = asked && !owes;
  const router = useRouter();
  useEffect(() => {
    if (!owes) return;
    closeUpgrade();
    closeTrialOffer();
    router.push(settingsHref("plan"));
  }, [owes, router]);
  // its code is fetched after the page's own (lazyTabs.tsx); once opened it stays, to close as it opened
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  if (!opened) return null;
  return (
    <Suspense>
      <TrialOffer
        open={open}
        why={words}
        note={giver !== null}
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
