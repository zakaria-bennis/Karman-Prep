// A moment as a calendar day in someone's own time zone, for the calendar feed (lib/calendar-feed).

/** Use a real IANA zone; a missing/invalid account zone can use the device zone. */
export function resolveCalendarTimeZone(preferred: string | null, device?: string): string {
  for (const candidate of [preferred, device, "UTC"]) {
    if (!candidate) continue;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: candidate });
      return candidate;
    } catch {
      // Try the next available zone.
    }
  }
  return "UTC";
}

export function dateKeyAt(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
