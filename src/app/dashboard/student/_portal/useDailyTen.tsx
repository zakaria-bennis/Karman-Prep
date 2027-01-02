// The Daily 10 from anywhere in the portal, the way the Library's card plays it: its placard, then the
// questions, over the portal (play/PlayLayer.tsx). Progress's "Start the Daily 10" used to leave
// for the old /learn/daily-ten page (found 2026-11-22).
"use client";

import { dailyLocked } from "./nextTask";
import { usePortalData } from "./portalData";
import { usePlay } from "./play/usePlay";
import { useWarm } from "./play/warm";
import { askUpgrade } from "./upgradeStore";
import { useFreshPage } from "./useFreshPage";

export function useDailyTen() {
  const data = usePortalData();
  const freshPage = useFreshPage();
  const { layer, play } = usePlay(undefined, (finished) => {
    // a finished Daily 10 changes Progress, so its numbers are read again in place
    if (finished) freshPage();
  });
  const open = !!data && !dailyLocked(data);
  useWarm(open ? [{ kind: "daily" }] : null);
  const start = () => {
    if (!data) return;
    if (dailyLocked(data)) return askUpgrade("questions");
    play({ kind: "daily" });
  };
  // done today: it opens again to look back, and is not called a start
  const word = data?.today.dailyDone
    ? "See today\u2019s Daily 10"
    : data?.begun?.daily
      ? "Keep going with Daily 10"
      : "Start Daily 10";
  return { layer, start, word };
}
