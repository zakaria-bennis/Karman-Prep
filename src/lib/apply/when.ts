// A day and a time as an applicant reads them, by their own clock. Pure, for the page and the emails.

/** A zone this browser or server knows; the east coast's when it does not. */
export function zoneOr(zone: string | null | undefined, other = "America/New_York"): string {
  try {
    if (zone) return (new Intl.DateTimeFormat("en-US", { timeZone: zone }), zone);
  } catch {
    // a zone newer than what runs here
  }
  return other;
}
const say = (iso: string, zone: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-US", { timeZone: zone, ...o });
/** "Tuesday, January 12" */
export const dayText = (iso: string, zone: string) =>
  say(iso, zone, { weekday: "long", month: "long", day: "numeric" });
/** "Tue, Jan 12" */
export const shortDay = (iso: string, zone: string) =>
  say(iso, zone, { weekday: "short", month: "short", day: "numeric" });
/** "4:00 PM", and with its zone's name "4:00 PM EST" */
export const timeText = (iso: string, zone: string, named = false) =>
  say(iso, zone, {
    hour: "numeric",
    minute: "2-digit",
    ...(named ? { timeZoneName: "short" } : {}),
  }).replace(/\u202f/g, " ");
/** A day without a time, as it is kept: "2027-01-22" */
export const dateOnly = (date: string) => dayText(`${date}T12:00:00Z`, "UTC");
/** The day they hear from us by. */
export const hearBy = (sent: string, days: number, zone: string) =>
  dayText(new Date(Date.parse(sent) + days * 86_400_000).toISOString(), zone);
