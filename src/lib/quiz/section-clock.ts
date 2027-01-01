"use client";
// The level check's clock in a tab that never saw the section: the browser was closed, or it is another device.
// The tab's own memory of the start (workspace.ts) is gone there, and the clock once began again, full.
import { useMemo } from "react";
import { sectionBegun, sectionStart } from "./workspace";

/** More than this between two answers was time away. */
const AWAY_MS = 180_000;
/** However long they took, there is a minute left to go on with. */
const LEFT_MS = 60_000;
const KEY = "karman-section-start";

/** At least how long a section was worked, from when its answers were given (ms). */
export function usedBetween(given: readonly string[], sectionSeconds: number): number {
  const at = given
    .map((t) => Date.parse(t))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
  let used = 0;
  for (let i = 1; i < at.length; i++) used += Math.min(at[i] - at[i - 1], AWAY_MS);
  return Math.max(0, Math.min(used, sectionSeconds * 1000 - LEFT_MS));
}

/** When this section began, as this device knows it: one at a time is kept. */
function deviceStart(attemptKey: string): number | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as [string, number] | null;
    return kept?.[0] === attemptKey && typeof kept[1] === "number" ? kept[1] : null;
  } catch {
    return null;
  }
}
function keepStart(attemptKey: string, start: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify([attemptKey, start]));
  } catch {
    // storage refused: a closed tab goes on from the answers
  }
}

/** Where the section's clock goes on. Back while it would still run, on the same device: it ran on, as the
 *  student was told. Later, or on another device: from the time the answers took, so nobody comes back to a
 *  section that is over. */
export function resumedStart(
  attemptKey: string,
  given: readonly string[],
  sectionSeconds: number,
  now = Date.now()
): number {
  const kept = deviceStart(attemptKey);
  if (kept !== null && kept <= now && now - kept < sectionSeconds * 1000 - LEFT_MS) return kept;
  return now - usedBetween(given, sectionSeconds);
}

/** Call it before the quiz screen is drawn, which reads the start. No key: no clock is on screen yet. */
export function useSectionClock(
  attemptKey: string | null,
  section: () => { given: readonly string[]; seconds: number }
) {
  useMemo(() => {
    if (!attemptKey || typeof window === "undefined") return;
    const { given, seconds } = section();
    const start = sectionBegun(attemptKey)
      ? sectionStart(attemptKey)
      : sectionStart(attemptKey, resumedStart(attemptKey, given, seconds));
    keepStart(attemptKey, start);
    // once for each section
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptKey]);
}
