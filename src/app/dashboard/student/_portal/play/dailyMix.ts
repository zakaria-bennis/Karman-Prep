"use client";
// Today's Daily 10, read once: made ready while the student is still on Today (warm.ts), then played by its
// Start (speed pass, 2026-12-03). It is not an action: those run one at a time, and a press would wait
// behind this one.
import type { actionDailyMix } from "@/app/learn/play-actions";
import { postStart } from "./postStart";

type MixResult = Awaited<ReturnType<typeof actionDailyMix>>;

/** How long a read stays good for Start: answers given in another tab meanwhile are caught by the
 *  quiz itself, but one read long ago is read again. */
const FRESH_MS = 10 * 60_000;

let held: { key: string; at: number; read: Promise<MixResult> } | null = null;

/** Whose read it is, as well as where and which day: a sign-out goes home without reloading the
 *  page (useSignOut.ts), so a sibling signing in next in the same tab must never be handed the
 *  first student's ten. `who` is the signed-in Clerk id (none on the local sign-in bypass, where
 *  every switch of account is a full page load). */
const keyOf = (timeZone: string, who: string | null | undefined) =>
  `${who ?? "-"}|${timeZone}|${new Date().toDateString()}`;

/** Today's mix, ahead of its Start: the read under way or kept, or a new one. */
export function dailyMix(timeZone: string, who: string | null | undefined): Promise<MixResult> {
  const key = keyOf(timeZone, who);
  if (held && held.key !== key) held = null;
  if (held && Date.now() - held.at < FRESH_MS) return held.read;
  const read = postStart({ kind: "daily", timeZone }) as Promise<MixResult>;
  const mine = { key, at: Date.now(), read };
  held = mine;
  // a failed read is never kept: the next start page asks again
  read.then(
    (r) => {
      if (!r.ok && held === mine) held = null;
    },
    () => {
      if (held === mine) held = null;
    }
  );
  return read;
}

/** Today's mix for Start: the start page's read when there is one (then let go, so the next start
 *  page reads the run as it stands after this play), or a new read. */
export function takeDailyMix(timeZone: string, who: string | null | undefined): Promise<MixResult> {
  const read = dailyMix(timeZone, who);
  held = null;
  return read;
}

/** Forget the kept read (tests). */
export function forgetDailyMix(): void {
  held = null;
}
