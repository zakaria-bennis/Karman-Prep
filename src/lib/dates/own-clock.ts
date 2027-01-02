// A page the server draws shows days and times on its owner's own clock. The server keeps UTC and only knows the time
// zone kept with the account, so it reads a moment's wall clock there; the browser's first draw does the same, so the
// two agree word for word, and from then on the device's own clock is used (components/portal/FirstDraw.tsx).
// Every date these pages show is read with a Date's local getters, and both answers below hold that way.

export type OwnClock = {
  /** The moment, as a Date whose local day and time are the owner's. */
  at: (moment: string | number) => Date;
  /** The true moment of a local day and time (midnight of a day, as calendar-days.ts makes it). */
  moment: (local: Date) => number;
};

export const DEVICE_CLOCK: OwnClock = {
  at: (moment) => new Date(moment),
  moment: (local) => local.getTime(),
};

const made = new Map<string, OwnClock>();

/** The clock on the wall in `zone`, wherever this runs. */
export function clockIn(zone: string): OwnClock {
  const known = made.get(zone);
  if (known) return known;
  const read = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  /** Its wall clock, written as if it were UTC. */
  const wall = (ms: number) => {
    const n: Record<string, number> = {};
    for (const { type, value } of read.formatToParts(ms)) n[type] = Number(value);
    return Date.UTC(n.year, n.month - 1, n.day, n.hour, n.minute, n.second);
  };
  const clock: OwnClock = {
    at: (moment) => {
      const d = new Date(wall(new Date(moment).getTime()));
      return new Date(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
        d.getUTCHours(),
        d.getUTCMinutes(),
        d.getUTCSeconds()
      );
    },
    moment: (local) => {
      const want = Date.UTC(
        local.getFullYear(),
        local.getMonth(),
        local.getDate(),
        local.getHours(),
        local.getMinutes(),
        local.getSeconds()
      );
      // twice: the first guess can lie on the other side of a daylight-saving change
      const first = want - (wall(want) - want);
      return want - (wall(first) - first);
    },
  };
  made.set(zone, clock);
  return clock;
}

/** How many minutes the clock on the wall in `zone` is behind UTC at this moment: what a device there answers to
 *  getTimezoneOffset(). */
export function behindUtc(zone: string, moment: number): number {
  const d = clockIn(zone).at(moment);
  const wall = Date.UTC(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    d.getHours(),
    d.getMinutes(),
    d.getSeconds()
  );
  return Math.round((moment - wall) / 60_000);
}
