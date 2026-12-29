// Why an outside tutor cannot have a session at a time: they teach then already. What it runs into comes from
// the database (own_session_clash); these are the words. Pure, tested.

/** What a time asked for runs into. */
export interface Clash {
  /** The time asked for: in a weekly row, the first week that doesn't fit. */
  on: string;
  start: string;
  end: string;
  /** users.id; null for a class. */
  student: string | null;
}

const said = (iso: string, zone: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-US", { timeZone: zone, ...o });

/** 5:00 to 6:00 PM; 11:30 AM to 12:30 PM. */
function hours(start: string, end: string, zone: string): string {
  const [a, b] = [start, end].map((t) =>
    said(t, zone, { hour: "numeric", minute: "2-digit" }).replace(/\s/g, " ")
  );
  return `${a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a} to ${b}`;
}

/** "You teach Chloe Nguyen from 5:00 to 6:00 PM that day. Pick another time."
 *  `first`: the time picked. A later week, or a session that starts on another day, is named by its date. */
export function clashLine(
  clash: Clash,
  who: string,
  { first, zone, now }: { first: string; zone: string; now: number }
): string {
  const day = (iso: string) => said(iso, zone, { weekday: "long", month: "long", day: "numeric" });
  const later = Date.parse(clash.on) !== Date.parse(first);
  const teach = `${Date.parse(clash.end) <= now ? "You taught" : "You teach"} ${who}`;
  const at = `from ${hours(clash.start, clash.end, zone)}`;
  const where =
    later || day(clash.start) !== day(first) ? `on ${day(clash.start)}, ${at}` : `${at} that day`;
  return `${later ? "Not every week is free. " : ""}${teach} ${where}. Pick another time.`;
}
