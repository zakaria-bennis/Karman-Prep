"use client";

// Speed: what the portal's first screen does not show is fetched once the browser is idle, so nothing waits for it
// later: the session screen first, since a class may be waiting, then the motion.
import { preloadMotion } from "./motion";
import { preloadSession } from "./useSessionTeach";

/** Returns the way to call it off. */
export function preloadLater(): () => void {
  const run = () => {
    preloadSession();
    preloadMotion();
  };
  if (typeof requestIdleCallback === "function") {
    const asked = requestIdleCallback(run, { timeout: 2000 });
    return () => cancelIdleCallback(asked);
  }
  const timer = window.setTimeout(run, 500);
  return () => window.clearTimeout(timer);
}
