"use client";
// The phone's Back closes the offer (Upgrade.tsx) and leaves the student on the page it lay over: it went to the page
// before (found 2027-01-01).
import { offersPro } from "@/lib/portal/locks";
import { BackCloses } from "./play/backCloses";
import { usePortalData } from "./portalData";
import { closeTrialOffer, useTrialOffer } from "./trial/offerStore";
import { closeUpgrade, useUpgrade } from "./upgradeStore";

const shut = () => {
  closeUpgrade();
  closeTrialOffer();
};

export function OfferBack() {
  const real = usePortalData();
  const why = useUpgrade();
  const plain = useTrialOffer();
  const open = (why !== null || plain !== null) && offersPro(real?.planId ?? "free");
  return open && !real?.proOverdue ? <BackCloses onBack={shut} /> : null;
}
