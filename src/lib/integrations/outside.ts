/** A service that never answers must not hold a booking open: every call to Cal.com or Zoom gives up after this. */
export const OUTSIDE_MS = 12_000;
export const giveUp = (ms = OUTSIDE_MS) => AbortSignal.timeout(ms);
