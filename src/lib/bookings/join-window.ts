/*
 * When a session can be joined, the same on every page: from 5 minutes before it begins (founder, 2026-11-16), and
 * past its end while it is still being held, until its tutor has closed the room or 15 minutes have gone. Only Join
 * follows this: the hours, the pay and what became of the session go by its own times. Pure, tested.
 */
export const JOIN_EARLY_MINUTES = 5;
/** No longer than attendance waits before it decides (attendance/decide.ts, SETTLE_MS). */
export const JOIN_LATE_MINUTES = 15;
const MIN = 60_000;

/** Times in ms. `closed`: its tutor has ended it. */
export const joinStands = (s: { start: number; end: number }, now: number, closed = false) =>
  now >= s.start - JOIN_EARLY_MINUTES * MIN && (now < s.end || (runsOver(s.end, now) && !closed));

/** Past its end, and maybe still being held. */
export const runsOver = (end: number, now: number) =>
  now >= end && now < end + JOIN_LATE_MINUTES * MIN;
