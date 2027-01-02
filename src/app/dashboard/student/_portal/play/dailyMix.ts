"use client";
// Today's Daily 10, read once: made ready while the student is still on Today (warm.ts), then played by its
// Start (speed pass, 2026-12-03). It is not an action: those run one at a time, and a press would wait
// behind this one.
import type { actionDailyMix } from "@/app/learn/play-actions";
import { DEFAULT_TIME_ZONE, dayKeyIn } from "@/lib/daily-ten/day";
import { postStart } from "./postStart";

type MixResult = Awaited<ReturnType<typeof actionDailyMix>>;

/** How long a read stays good for Start: answers given in another tab meanwhile are caught by the
 *  quiz itself, but one read long ago is read again. */
const FRESH_MS = 10 * 60_000;

let held: { key: string; at: number; read: Promise<MixResult> } | null = null;

/** The day turns at the student's own midnight, which the server knows (src/lib/student/own-day.ts): this device's, or
 *  Central for an account whose time zone is not known. A read is let go at either. */
const dayHere = () => {
  const now = new Date();
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `${dayKeyIn(now, here)}|${dayKeyIn(now, DEFAULT_TIME_ZONE)}`;
};

/** Whose read it is, as well as which day: a sign-out goes home without reloading the
 *  page (useSignOut.ts), so a sibling signing in next in the same tab must never be handed the
 *  first student's ten. `who` is the signed-in Clerk id (none on the local sign-in bypass, where
 *  every switch of account is a full page load). */
const keyOf = (who: string | null | undefined) => `${who ?? "-"}|${dayHere()}`;

/** Today's mix, ahead of its Start: the read under way or kept, or a new one. */
export function dailyMix(who: string | null | undefined): Promise<MixResult> {
  const key = keyOf(who);
  if (held && held.key !== key) held = null;
  if (held && Date.now() - held.at < FRESH_MS) return held.read;
  const read = postStart({ kind: "daily" }) as Promise<MixResult>;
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
export function takeDailyMix(who: string | null | undefined): Promise<MixResult> {
  const read = dailyMix(who);
  held = null;
  return read;
}

/** Forget the kept read: the ten have moved on since (warm.ts forgetWarm). */
export function forgetDailyMix(): void {
  held = null;
}
