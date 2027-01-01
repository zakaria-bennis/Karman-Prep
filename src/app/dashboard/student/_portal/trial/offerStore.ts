// The free-trial offer's one switch (TrialOffer.tsx), so any part of the portal can open it: the
// trial bar, a locked thing, and the last step of the first-run tour (founder, 2026-12-20: the trial
// "pops up, just kind of like how Acely does it"). `from` says what opened it, for the counts.
import { useSyncExternalStore } from "react";
import { dropSecondTap } from "../secondTap";

export type TrialOfferFrom = "bar" | "lock" | "tour" | "first-visit" | "workshops";

let open: TrialOfferFrom | null = null;
const heard = new Set<() => void>();
const tell = () => heard.forEach((l) => l());

export function openTrialOffer(from: TrialOfferFrom) {
  open = from;
  dropSecondTap();
  tell();
}

export function closeTrialOffer() {
  open = null;
  dropSecondTap();
  tell();
}

const subscribe = (l: () => void) => {
  heard.add(l);
  return () => heard.delete(l);
};
const read = () => open;
export const useTrialOffer = () => useSyncExternalStore(subscribe, read, () => null);
