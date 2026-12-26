// The Daily 10 from anywhere in the portal, the way the Library's card plays it: its placard, then the
// questions, over the portal (play/PlayLayer.tsx). Progress's "Start the Daily 10" used to leave
// for the old /learn/daily-ten page (found 2026-11-22).
"use client";

import { useRouter } from "next/navigation";
import { isLocked } from "@/lib/portal/locks";
import { usePlay } from "./play/usePlay";
import { useWarm } from "./play/warm";
import { askUpgrade, type Gate } from "./upgradeStore";

export function useDailyTen(gate: Gate) {
  const router = useRouter();
  const { layer, play } = usePlay(undefined, (finished) => {
    // a finished Daily 10 changes Progress, so its numbers are read again in place
    if (finished) router.refresh();
  });
  const open = !!gate && !isLocked("questions", gate.planId, gate.access);
  useWarm(open ? [{ kind: "daily" }] : null);
  const start = () => {
    if (!gate) return;
    if (isLocked("questions", gate.planId, gate.access)) return askUpgrade("questions");
    play({ kind: "daily" });
  };
  return { layer, start };
}
