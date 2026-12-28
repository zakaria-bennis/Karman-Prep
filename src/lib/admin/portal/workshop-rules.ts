/*
 * The rules of the Workshops page, pure so they are unit-tested: what a pasted link means, a Central
 * day and time as a moment, and what a workshop still needs before it is ready.
 */
import { addDays, zonedMidnight } from "@/lib/admin/money/time";

const MINUTE = 60_000;

/** The one link in what was pasted: a bare address, or Zoom's whole invitation with the link inside.
 *  Null when there is none. */
export function linkIn(pasted: string): string | null {
  const found =
    /https:\/\/[^\s<>"']+/i.exec(pasted)?.[0] ??
    // "us02web.zoom.us/j/123", copied without its front
    (/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S+$/i.test(pasted.trim()) ? `https://${pasted.trim()}` : null);
  if (!found) return null;
  try {
    const url = new URL(found.replace(/[.,;)\]]+$/, ""));
    return url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

/** A day ("2027-01-10") and a clock time ("17:00") in Central, as a moment; null for a day that is not
 *  one. Counted back from the next midnight after noon, so the two clock changes a year never move it. */
export function centralMoment(day: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, m, date] = d.slice(1).map(Number);
  const [hour, minute] = t.slice(1).map(Number);
  const real = new Date(Date.UTC(y, m - 1, date));
  if (real.getUTCMonth() !== m - 1 || real.getUTCDate() !== date || hour > 23 || minute > 59)
    return null;
  if (hour < 3) return zonedMidnight(y, m, date) + (hour * 60 + minute) * MINUTE;
  const next = addDays({ y, m, d: date }, 1);
  return zonedMidnight(next.y, next.m, next.d) - ((24 - hour) * 60 - minute) * MINUTE;
}

export interface WorkshopFacts {
  startsAt: string;
  endsAt: string;
  hostId: string | null;
  joinUrl: string | null;
  recordingUrl: string | null;
  cancelled: boolean;
}

export type WorkshopNeed =
  | "off"
  | "both"
  | "host"
  | "link"
  | "ready"
  | "live"
  | "recording"
  | "done";

/** What a workshop still needs, or where it stands. */
export function needOf(w: WorkshopFacts, now: number): WorkshopNeed {
  if (w.cancelled) return "off";
  if (Date.parse(w.endsAt) <= now) return w.recordingUrl ? "done" : "recording";
  if (!w.hostId && !w.joinUrl) return "both";
  if (!w.hostId) return "host";
  if (!w.joinUrl) return "link";
  return Date.parse(w.startsAt) <= now ? "live" : "ready";
}

export const NEED_WORDS: Record<WorkshopNeed, string> = {
  off: "Called off",
  both: "No teacher or link",
  host: "No teacher",
  link: "No link",
  ready: "Ready",
  live: "On now",
  recording: "No recording",
  done: "Recorded",
};
