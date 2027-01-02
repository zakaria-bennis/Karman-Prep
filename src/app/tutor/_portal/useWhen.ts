"use client";

// The tutor's own clock, for every day and hour a page shows (tutorData.tsx).
//
// The browser knows that clock; the server, which draws the page first, knows only the zone this tutor's browser
// was last in (components/portal/useKeepZone.tsx). So the first picture is drawn in that zone, whole, and the
// browser's own clock takes over once it has the page: the same words, unless the tutor has traveled. Before a
// zone is kept (a first visit) `known` is false: then a page leaves the words' place empty, never a guess.
import { createContext, useCallback, useContext, useMemo } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { ago, clock, dayIn, dayWord, daysFrom, useTutor } from "./tutorData";

/** The zone kept for this tutor, for the server's picture of the page. */
export const KeptZone = createContext<string | null>(null);

const faces = new Map<string, Intl.DateTimeFormat>();
/** What a clock on the wall in `zone` shows at this time, as the time this machine's own clock shows the same:
 *  everything that reads a day or an hour from it then says the zone's. */
function wallIn(zone: string, iso: string): string {
  let face = faces.get(zone);
  if (!face) {
    const two = "2-digit";
    face = new Intl.DateTimeFormat("en-US", {
      ...{ timeZone: zone, hourCycle: "h23", year: "numeric" },
      ...{ month: two, day: two, hour: two, minute: two, second: two },
    });
    faces.set(zone, face);
  }
  const at: Record<string, number> = {};
  for (const p of face.formatToParts(new Date(iso))) at[p.type] = Number(p.value);
  return new Date(at.year, at.month - 1, at.day, at.hour, at.minute, at.second).toISOString();
}

export interface When {
  /** The tutor's clock is known: in the browser always, on the server when their zone is kept. */
  known: boolean;
  /** Now: the browser's, or when the server read the page. */
  now: number;
  /** A time as the page's words read it. In the browser it is the time itself. */
  own: (iso: string) => string;
  clock: (iso: string) => string;
  daysFrom: (iso: string, now: number) => number;
  dayWord: (iso: string, now: number) => string;
  dayIn: (iso: string, now: number) => string;
  ago: (iso: string | null, now: number) => string;
}

export function useWhen(): When {
  const kept = useContext(KeptZone);
  const { now } = useTutor();
  const mounted = useMounted();
  const own = useCallback(
    (iso: string) => (mounted ? iso : wallIn(kept ?? "UTC", iso)),
    [mounted, kept]
  );
  return useMemo(() => {
    const at = (ms: number) => (mounted ? ms : Date.parse(own(new Date(ms).toISOString())));
    return {
      known: mounted || !!kept,
      now: mounted ? Date.now() : Date.parse(now),
      own,
      clock: (iso) => clock(own(iso)),
      daysFrom: (iso, ms) => daysFrom(own(iso), at(ms)),
      dayWord: (iso, ms) => dayWord(own(iso), at(ms)),
      dayIn: (iso, ms) => dayIn(own(iso), at(ms)),
      ago: (iso, ms) => ago(iso && own(iso), at(ms)),
    };
  }, [mounted, kept, now, own]);
}
