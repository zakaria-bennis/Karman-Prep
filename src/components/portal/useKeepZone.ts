"use client";
import { useEffect } from "react";
import { keepZoneAction } from "@/lib/portal/keep-zone";

/** The account learns which time zone its owner is in, once in each browser. `who` is whose portal it is, null on
 *  a design page. */
export function useKeepZone(
  who: string | null | undefined,
  keep: (zone: string) => Promise<{ ok: boolean }>
) {
  useEffect(() => {
    if (!who) return;
    const key = `karman-zone:${who}`;
    try {
      if (localStorage.getItem(key)) return;
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      keep(zone).then(
        (r) => r.ok && localStorage.setItem(key, zone),
        () => undefined
      );
    } catch {
      /* storage blocked: the next visit tries again */
    }
  }, [who, keep]);
}

/** For a portal's page: draws nothing. */
export function KeepZone({ who }: { who: string }) {
  useKeepZone(who, keepZoneAction);
  return null;
}
