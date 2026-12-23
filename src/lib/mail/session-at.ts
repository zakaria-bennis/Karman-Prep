import { safeTimeZone } from "@/lib/daily-ten/day";

const clock = (d: Date, timeZone: string, zone: boolean) =>
  d
    .toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      ...(zone ? { timeZoneName: "short" } : {}),
    })
    // some engines put a narrow space before AM
    .replace(/\u202f/g, " ");
const day = (d: Date, timeZone: string) =>
  d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone });

/** "Tuesday, January 5" and "5:00 to 6:00 PM CST" (or "11:30 AM to 12:30 PM CST"). */
export function sessionAt(start: Date, end: Date, zone: string | null) {
  const timeZone = safeTimeZone(zone);
  const [from, to] = [clock(start, timeZone, false), clock(end, timeZone, true)];
  const same = to.includes(` ${from.slice(-2)} `);
  return { day: day(start, timeZone), time: `${same ? from.slice(0, -3) : from} to ${to}` };
}

/** "Monday, January 4, 4:00 PM CST". */
export const momentAt = (at: Date, zone: string | null) => {
  const timeZone = safeTimeZone(zone);
  return `${day(at, timeZone)}, ${clock(at, timeZone, true)}`;
};
