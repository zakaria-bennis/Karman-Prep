// The Daily 10 from anywhere in the portal, the way the Library's card plays it: its placard, then the
// questions, over the portal (play/PlayLayer.tsx). Progress's "Start the Daily 10" used to leave
// for the old /learn/daily-ten page (found 2026-11-22).
"use client";

import { useRouter } from "next/navigation";
import { dailyLocked } from "./nextTask";
import { usePortalData } from "./portalData";
import { usePlay } from "./play/usePlay";
import { useWarm } from "./play/warm";
import { askUpgrade } from "./upgradeStore";

export function useDailyTen() {
  const data = usePortalData();
  const router = useRouter();
  const { layer, play } = usePlay(undefined, (finished) => {
    // a finished Daily 10 changes Progress, so its numbers are read again in place
    if (finished) router.refresh();
  });
  const open = !!data && !dailyLocked(data);
  useWarm(open ? [{ kind: "daily" }] : null);
  const start = () => {
    if (!data) return;
    if (dailyLocked(data)) return askUpgrade("questions");
    play({ kind: "daily" });
  };
  return { layer, start };
}
