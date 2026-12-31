/*
 * When something is, as the reader says it: in their own time zone, with no zone named (founder, 2026-12-30). A zone
 * is named only when theirs is not known, so a time that may not be their own is never read as if it were.
 */
import { DEFAULT_TIME_ZONE, safeTimeZone } from "@/lib/daily-ten/day";

/** A saved zone that is a place someone lives in, or null. UTC is a machine's. */
export const livedZone = (zone: string | null | undefined): string | null =>
  zone && !/^(Etc\/)?(UTC|GMT|UCT|Universal|Zulu)$/i.test(zone) && safeTimeZone(zone) === zone
    ? zone
    : null;

/** The zone to say a time in. `near` is one of someone close to them (a parent's student), for when theirs is not
 *  known; with neither, Central. */
export function zoneFor(zone: string | null | undefined, near?: string | null) {
  const own = livedZone(zone);
  return { timeZone: own ?? livedZone(near) ?? DEFAULT_TIME_ZONE, named: !own };
}

/** "5:00 PM", with "CST" after it when the reader's zone is not known. */
export function clockAt(at: Date, zone: string | null | undefined, near?: string | null): string {
  const { timeZone, named } = zoneFor(zone, near);
  return (
    at
      .toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZone,
        ...(named ? { timeZoneName: "short" } : {}),
      })
      // some engines put a narrow space before AM
      .replace(/\u202f/g, " ")
  );
}
const day = (d: Date, timeZone: string) =>
  d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone });

/** "Tuesday, January 5" and "5:00 to 6:00 PM" (or "11:30 AM to 12:30 PM"). */
export function sessionAt(start: Date, end: Date, zone: string | null, near?: string | null) {
  const { timeZone } = zoneFor(zone, near);
  const [from, half] = clockAt(start, timeZone).split(" ");
  const to = clockAt(end, zone, near);
  return {
    day: day(start, timeZone),
    time: `${to.split(" ")[1] === half ? from : `${from} ${half}`} to ${to}`,
  };
}

/** "Monday, January 4, 4:00 PM". */
export const momentAt = (at: Date, zone: string | null, near?: string | null) =>
  `${day(at, zoneFor(zone, near).timeZone)}, ${clockAt(at, zone, near)}`;
