/*
 * The time zones a student has been in, so that a trip never changes a day already practiced: each moment belongs to
 * the day it was where they were then. The zone of now is users.time_zone; the ones before it are in
 * student_settings.prefs under PAST_ZONES, oldest first, each with the moment it ended. Pure.
 */
import { safeTimeZone } from "@/lib/daily-ten/day";

export const PAST_ZONES = "pastZones";
/** The most kept: two devices that disagree would add one at every change of device. */
const MOST = 40;

export type PastZone = { zone: string; until: string };

export function readPastZones(value: unknown): PastZone[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is PastZone =>
      typeof v?.zone === "string" && typeof v?.until === "string" && !!Date.parse(v.until)
  );
}

/** The list once the student has left `zone`. */
export const withPastZone = (past: unknown, zone: string, now: Date): PastZone[] =>
  [...readPastZones(past), { zone, until: now.toISOString() }].slice(-MOST);

/** The zone the student was in at a moment. */
export function zoneAt(
  past: readonly PastZone[],
  current: string | null | undefined
): (at: string | number | Date) => string {
  const here = safeTimeZone(current);
  const before = past.map((p) => ({ zone: safeTimeZone(p.zone), until: Date.parse(p.until) }));
  return (at) => {
    const t = new Date(at).getTime();
    return before.find((p) => t < p.until)?.zone ?? here;
  };
}

/** The same, from the account's row with its settings beside it (one row, or a list of one). */
export const zonesOf = (
  row: {
    time_zone?: string | null;
    student_settings?: { past: unknown } | { past: unknown }[] | null;
  } | null
) => zoneAt(readPastZones([row?.student_settings ?? []].flat()[0]?.past), row?.time_zone);
