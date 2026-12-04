// How many questions an endless run freezes (play-runs.ts startEndless).
/** Endless: the most questions one run draws from, never repeating one. */
export const ENDLESS_POOL = 120;
/** Endless: a skill's questions in a run, at the least. It was 8, which froze some 300 questions for
 *  a section's run (34 to 38 skills), well past ENDLESS_POOL, and reading and saving them was most of
 *  a 4-second start (sub-second starts, 2026-12-03). At 4 a section's run holds about 150, spread over
 *  every skill as before; a domain's or a skill's run is unchanged. Math still tops up on demand. */
export const ENDLESS_MIN_SHARE = 4;
/** How many questions of each skill an endless run freezes: about ENDLESS_POOL in all, at least
 *  ENDLESS_MIN_SHARE a skill. */
export function endlessShare(skillCount: number): number {
  return Math.max(ENDLESS_MIN_SHARE, Math.ceil(ENDLESS_POOL / Math.max(1, skillCount)));
}
