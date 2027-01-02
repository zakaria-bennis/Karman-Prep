"use client";

// The words for a day and an hour, on the tutor's own clock (tutorData.tsx).
//
// The browser knows that clock; the server, which draws the page first, knows only the zone this tutor's browser
// was last in (components/portal/useKeepZone.tsx). So the first picture is drawn in that zone, whole, and the
// browser's own clock takes over once it has the page: the same words, unless the tutor has traveled. Before a
// zone is kept (a first visit) `known` is false: then a page leaves the words' place empty, never a guess.
import { createContext, useContext, useMemo } from "react";
import { useMounted } from "@/app/dashboard/student/_portal/useMounted";
import { ago, clock, dayIn, dayWord, daysFrom } from "./tutorData";

/** The zone kept for this tutor, for the server's picture of the page. */
export const KeptZone = createContext<string | null>(null);

export interface When {
  /** The tutor's clock is known: in the browser always, on the server when their zone is kept. */
  known: boolean;
  clock: (iso: string) => string;
  daysFrom: (iso: string, now: number) => number;
  dayWord: (iso: string, now: number) => string;
  dayIn: (iso: string, now: number) => string;
  ago: (iso: string | null, now: number) => string;
}

export function useWhen(): When {
  const kept = useContext(KeptZone);
  const mounted = useMounted();
  const zone = mounted ? undefined : (kept ?? "UTC");
  return useMemo(
    () => ({
      known: mounted || !!kept,
      clock: (iso) => clock(iso, zone),
      daysFrom: (iso, now) => daysFrom(iso, now, zone),
      dayWord: (iso, now) => dayWord(iso, now, zone),
      dayIn: (iso, now) => dayIn(iso, now, zone),
      ago: (iso, now) => ago(iso, now, zone),
    }),
    [mounted, kept, zone]
  );
}
