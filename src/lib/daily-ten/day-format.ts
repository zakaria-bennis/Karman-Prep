/*
 * One formatter a time zone, for a moment's calendar day. Making a formatter takes far longer than using
 * it: a page that asked for the day of twenty thousand answers spent a second making twenty thousand
 * of them (speed round, 2026-12-31). There are only as many as there are real zones.
 */
const made = new Map<string, Intl.DateTimeFormat>();

/** Formats a moment as YYYY-MM-DD in this zone. Throws when the zone is not a real one, every time. */
export function dayFormat(timeZone: string): Intl.DateTimeFormat {
  let format = made.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    made.set(timeZone, format);
  }
  return format;
}
