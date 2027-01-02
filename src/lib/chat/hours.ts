// The hours tutors answer chat: 9 AM to 9 PM Central. Each reader is told them on their own clock.

const OPENS = 9 * 60;
const MINUTE = 60_000;
const DAY = 24 * 60;

const central = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  timeZone: "America/Chicago",
});
/** Minutes since midnight, Central. */
const minutesAt = (at: number) => {
  const part = (type: string) =>
    Number(central.formatToParts(at).find((p) => p.type === type)?.value);
  return part("hour") * 60 + part("minute");
};

/** When tutors are next back, as a moment: the page shows it on its reader's clock. */
export function tutorBack(now: Date = new Date()): Date {
  const from = Math.floor(now.getTime() / MINUTE) * MINUTE;
  const at = from + ((OPENS - minutesAt(from) + DAY) % DAY || DAY) * MINUTE;
  // a night the clocks change is an hour longer or shorter
  return new Date(at + (OPENS - minutesAt(at)) * MINUTE);
}
