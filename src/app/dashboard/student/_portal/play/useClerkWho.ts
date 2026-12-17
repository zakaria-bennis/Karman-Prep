"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

/** How long the Daily 10 waits for Clerk's script before reading without an id. A student whose
 *  browser never loads it (an ad blocker, a dropped request) is still signed in by the cookie, so
 *  the read goes on; the worst case is one more read if Clerk arrives later. */
export const CLERK_WAIT_MS = 4000;

/** Whose Daily 10 read this is. `ready` is false until Clerk has loaded or the wait is over, and
 *  stays true after; `who` is the signed-in id once Clerk knows it, undefined before. */
/** Once one wait on this page is over, a later one (the layer after its start page) does not wait
 *  again: a browser that blocks Clerk would otherwise keep the Daily 10 waiting twice. */
let waitedOnPage = false;
/** The signed-in id Clerk last gave on this page. The page lives on through a sign-out and the next
 *  sign-in (no reload), so a change of student forgets the earlier wait: theirs waits afresh. */
let seenUser: string | null | undefined;

export function useClerkWho(enabled = true): { ready: boolean; who: string | null | undefined } {
  const { isLoaded, userId } = useAuth();
  const [waited, setWaited] = useState(waitedOnPage);
  useEffect(() => {
    if (!isLoaded || userId === seenUser) return;
    const changed = seenUser !== undefined;
    seenUser = userId;
    if (!changed) return;
    waitedOnPage = false;
    setWaited(false);
  }, [isLoaded, userId]);
  useEffect(() => {
    if (!enabled || isLoaded || waited) return;
    const timer = window.setTimeout(() => {
      waitedOnPage = true;
      setWaited(true);
    }, CLERK_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [enabled, isLoaded, waited]);
  return { ready: isLoaded || waited, who: isLoaded ? userId : undefined };
}

/** Only the Daily 10 waits for Clerk (its read is kept under the signed-in id); every other
 *  activity opens at once. */
export const waitsForClerk = (kind: string) => kind === "daily";

/** Forget an earlier wait (tests). */
export function forgetClerkWait(): void {
  waitedOnPage = false;
  seenUser = undefined;
}
