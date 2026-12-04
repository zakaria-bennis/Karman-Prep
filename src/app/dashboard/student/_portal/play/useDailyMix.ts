"use client";

import { useEffect, useState } from "react";
import { dailyMix } from "./dailyMix";
import { useClerkWho } from "./useClerkWho";

type MixResult = Awaited<ReturnType<typeof dailyMix>>;

/** The Daily 10 start page's read of today's ten, made once Clerk knows who is signed in (or has
 *  not loaded within the wait), so a late id never starts a second read. "failed" when it could not
 *  be made; null while it is under way, and on the design page (`enabled` false). */
export function useDailyMix(enabled: boolean): MixResult | "failed" | null {
  const { ready, who } = useClerkWho(enabled);
  const [read, setRead] = useState<MixResult | "failed" | null>(null);
  useEffect(() => {
    if (!enabled || !ready) return;
    let live = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    dailyMix(timeZone, who)
      .then((r) => live && setRead(r))
      .catch(() => live && setRead("failed"));
    return () => {
      live = false;
    };
  }, [enabled, ready, who]);
  return read;
}
