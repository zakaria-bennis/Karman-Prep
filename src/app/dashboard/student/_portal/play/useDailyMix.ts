"use client";
// The Daily 10 start page's one read of today's ten (play/dailyMix.ts), made only once Clerk has
// loaded: before that the signed-in id is not known yet, and a read under no id would be dropped the
// moment the id arrives and made again (PR 377's "read once" undone).
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { dailyMix } from "./dailyMix";

type MixResult = Awaited<ReturnType<typeof dailyMix>>;

/** Today's mix, or null while it is read (or while nothing is to be read), or "failed". */
export function useDailyMix(enabled: boolean): MixResult | "failed" | null {
  const { isLoaded, userId } = useAuth();
  const [read, setRead] = useState<MixResult | "failed" | null>(null);
  useEffect(() => {
    if (!enabled || !isLoaded) return;
    let live = true;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    dailyMix(timeZone, userId)
      .then((r) => live && setRead(r))
      .catch(() => live && setRead("failed"));
    return () => {
      live = false;
    };
  }, [enabled, isLoaded, userId]);
  return read;
}
