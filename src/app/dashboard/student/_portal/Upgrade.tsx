"use client";

// What opens over the portal when a student reaches for Pro (founder, 2026-12-20): the free-trial
// offer (trial/TrialOffer.tsx). A locked thing opens it with its reason as the heading
// (`askUpgrade(why)`, upgradeStore.ts); the trial bar and the tour open it plain (`openTrialOffer`).
// A student whose Pro waits for a failed payment goes to where it is paid instead.
// Only a student who can be offered Pro sees it (sellsPro). One whose school or tutor gives them Karman reads why the
// thing is locked, with nothing to buy (givenWords). The one exception (founder, 2026-12-31: "Everyone, tutor's
// students too"): a locked workshop opens its own sheet, with the plans that have them (trial/WorkshopsSheet.tsx), for
// an outside tutor's student as for anyone else but a school's. Its Get Pro opens Pro's card for both.
import { givenWords, giverOf, offersPro, upgradeWords } from "@/lib/portal/locks";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { settingsHref } from "@/lib/portal/settings-rules";
import { TrialOffer, WorkshopsSheet } from "./lazyTabs";
import { usePortalData } from "./portalData";
import { closeTrialOffer, openTrialOffer, useTrialOffer } from "./trial/offerStore";
import { closeUpgrade, useUpgrade } from "./upgradeStore";

export default function Upgrade() {
  const why = useUpgrade();
  const plain = useTrialOffer();
  const real = usePortalData();
  // the design page has no plan: it shows what Free would be offered
  const planId = real?.planId ?? "free";
  // "plan" is the bare ask (no reason to give): the offer's own heading says it
  const gives = giverOf(real);
  // a Cohort seat that waits to open has workshops coming: the offer's own line says when
  const workshops = why === "workshops" && gives !== "school" && !real?.cohortOpens;
  const picked = plain === "workshops";
  const giver = picked && gives === "tutor" ? null : gives;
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
  const [opened, setOpened] = useState({ offer: false, workshops: false });
  if (open && !opened[workshops ? "workshops" : "offer"])
    setOpened({ ...opened, [workshops ? "workshops" : "offer"]: true });
  return (
    <>
      {opened.workshops && (
        <Suspense>
          <WorkshopsSheet
            open={open && workshops}
            planId={planId}
            giver={gives}
            onPro={() => {
              closeUpgrade();
              openTrialOffer("workshops");
            }}
            onClose={closeUpgrade}
          />
        </Suspense>
      )}
      {opened.offer && (
        <Suspense>
          <TrialOffer
            open={open && !workshops}
            why={words}
            note={giver !== null}
            hadPlan={real?.hadPlan}
            fromTutor={real?.proFromTutor}
            cohortOpens={real?.cohortOpens}
            onClose={() => {
              closeUpgrade();
              closeTrialOffer();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
