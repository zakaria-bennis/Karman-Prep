"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";
import { dailyMix } from "./dailyMix";

type MixResult = Awaited<ReturnType<typeof dailyMix>>;

/** How long the Daily 10 waits for Clerk's script before reading without an id. A student whose
 *  browser never loads it (an ad blocker, a dropped request) is still signed in by the cookie, so
 *  the read goes on; the worst case is one more read if Clerk arrives later. */
export const CLERK_WAIT_MS = 4000;

/** Whose Daily 10 read this is. `ready` is false until Clerk has loaded or the wait is over, and
 *  stays true after; `who` is the signed-in id once Clerk knows it, undefined before. */
export function useClerkWho(enabled = true): { ready: boolean; who: string | null | undefined } {
  const { isLoaded, userId } = useAuth();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!enabled || isLoaded) return;
    const timer = window.setTimeout(() => setWaited(true), CLERK_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [enabled, isLoaded]);
  return { ready: isLoaded || waited, who: isLoaded ? userId : undefined };
}

/** Only the Daily 10 waits for Clerk (its read is kept under the signed-in id); every other
 *  activity opens at once. */
export const waitsForClerk = (kind: string) => kind === "daily";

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
