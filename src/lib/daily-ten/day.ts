/*
 * Calendar days in a time zone. The Daily 10 and the streak go by the student's own (src/lib/student/own-day.ts), the
 * challenge by Central.
 */
import { dayFormat } from "./day-format";

export const DEFAULT_TIME_ZONE = "America/Chicago";

export function safeTimeZone(zone: string | null | undefined): string {
  if (!zone) return DEFAULT_TIME_ZONE;
  try {
    dayFormat(zone);
    return zone;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

/** YYYY-MM-DD in the given time zone. */
export function dayKeyIn(at: Date, zone: string): string {
  const parts = dayFormat(safeTimeZone(zone)).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
